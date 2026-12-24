"""Gemini structured-JSON generator with strict citation verification and safe errors."""

from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass
from typing import Any, Callable, Dict, List, Optional

from pydantic import BaseModel, Field, ValidationError

from .prompts import (
    INSUFFICIENT_EVIDENCE_MESSAGE,
    SYSTEM_PROMPT,
    build_user_prompt,
)

logger = logging.getLogger(__name__)


class LLMStructuredOutput(BaseModel):
    """Expected JSON schema returned by Gemini."""

    answer: str = Field(..., min_length=1)
    cited_chunk_ids: List[str] = Field(default_factory=list)
    sufficient_evidence: bool


@dataclass
class GenerationResult:
    answer: str
    cited_chunk_ids: List[str]
    sufficient_evidence: bool
    model: str


class GeneratorError(RuntimeError):
    """Safe, user-facing generation error that never leaks secrets or traces."""


class GeminiGenerator:
    """Wrapper over google-genai with structured JSON output and strict citation validation."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "gemini-3.5-flash-lite",
        fallback_model: str = "gemini-3.1-flash-lite",
        timeout_seconds: int = 30,
        max_retries: int = 2,
        raw_caller: Optional[Callable[[str, str], str]] = None,
    ) -> None:
        self._api_key = api_key.strip()
        self.model = model
        self.fallback_model = fallback_model.strip() if fallback_model else ""
        self.timeout_seconds = timeout_seconds
        self.max_retries = max(0, int(max_retries))
        self._raw_caller = raw_caller
        self._client: Any = None

    @property
    def is_configured(self) -> bool:
        return bool(self._api_key) or self._raw_caller is not None

    def _get_client(self) -> Any:
        if self._client is None:
            if not self._api_key:
                raise GeneratorError(
                    "Chưa cấu hình GEMINI_API_KEY cho dịch vụ hỏi đáp. Vui lòng thiết lập trong rag/.env."
                )
            from google import genai
            from google.genai import types

            http_options = types.HttpOptions(timeout=self.timeout_seconds * 1000)
            self._client = genai.Client(api_key=self._api_key, http_options=http_options)
        return self._client

    def _call_llm(self, system_prompt: str, user_prompt: str) -> str:
        if self._raw_caller is not None:
            return self._raw_caller(system_prompt, user_prompt)

        from google.genai import types

        client = self._get_client()
        config = types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.1,
            response_mime_type="application/json",
            response_schema=LLMStructuredOutput,
        )
        transient_codes = {429, 500, 502, 503, 504}
        models_to_try = [self.model]
        if self.fallback_model and self.fallback_model != self.model:
            models_to_try.append(self.fallback_model)

        last_exc: Optional[Exception] = None
        last_model = self.model
        response = None

        for model_name in models_to_try:
            last_model = model_name
            attempts = self.max_retries + 1 if model_name == self.model else 2
            for attempt in range(attempts):
                try:
                    response = client.models.generate_content(
                        model=model_name,
                        contents=user_prompt,
                        config=config,
                    )
                    break
                except Exception as exc:
                    last_exc = exc
                    code = getattr(exc, "code", None)
                    is_transient = code in transient_codes or type(exc).__name__ in {
                        "ServerError",
                        "TimeoutError",
                        "ReadTimeout",
                        "ConnectTimeout",
                    }
                    if is_transient and attempt + 1 < attempts:
                        delay = 0.8 * (attempt + 1)
                        logger.warning(
                            "Transient Gemini error (%s, code=%s) on %s — retrying in %.1fs (%d/%d)",
                            type(exc).__name__,
                            code,
                            model_name,
                            delay,
                            attempt + 1,
                            attempts,
                        )
                        time.sleep(delay)
                        continue
                    if is_transient and model_name != models_to_try[-1]:
                        logger.warning(
                            "Model %s unavailable (code=%s), switching to fallback %s",
                            model_name,
                            code,
                            models_to_try[-1],
                        )
                        break
                    # Never leak API key or raw SDK internals to callers
                    logger.error(
                        "Gemini API call failed: %s (model=%s, code=%s)",
                        type(exc).__name__,
                        model_name,
                        code,
                    )
                    raise GeneratorError(
                        "Không thể kết nối tới mô hình ngôn ngữ vào lúc này. Vui lòng thử lại sau."
                    ) from None
            if response is not None:
                break

        if response is None:
            code = getattr(last_exc, "code", None) if last_exc else None
            logger.error(
                "Gemini API call exhausted retries: %s (model=%s, code=%s)",
                type(last_exc).__name__ if last_exc else "UnknownError",
                last_model,
                code,
            )
            raise GeneratorError(
                "Không thể kết nối tới mô hình ngôn ngữ vào lúc này. Vui lòng thử lại sau."
            ) from None

        text = getattr(response, "text", None)
        if not text or not isinstance(text, str):
            raise GeneratorError("Mô hình ngôn ngữ không trả về nội dung hợp lệ.")
        return text

    @staticmethod
    def _parse_structured_json(raw_text: str) -> LLMStructuredOutput:
        cleaned = raw_text.strip()
        if cleaned.startswith("```"):
            lines = cleaned.splitlines()
            if lines and lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            cleaned = "\n".join(lines).strip()
        try:
            payload = json.loads(cleaned)
            return LLMStructuredOutput.model_validate(payload)
        except (json.JSONDecodeError, ValidationError):
            raise GeneratorError("Định dạng phản hồi từ mô hình ngôn ngữ không hợp lệ.") from None

    def generate(
        self,
        question: str,
        context_block: str,
        allowed_chunk_ids: List[str],
    ) -> GenerationResult:
        """Generate a grounded answer and strictly validate cited_chunk_ids."""
        if not context_block.strip() or not allowed_chunk_ids:
            return GenerationResult(
                answer=INSUFFICIENT_EVIDENCE_MESSAGE,
                cited_chunk_ids=[],
                sufficient_evidence=False,
                model=self.model,
            )

        user_prompt = build_user_prompt(question=question, context_block=context_block)
        raw_text = self._call_llm(SYSTEM_PROMPT, user_prompt)
        parsed = self._parse_structured_json(raw_text)

        allowed_set = set(allowed_chunk_ids)
        # Preserve order, deduplicate, and strictly reject hallucinated chunk IDs
        valid_citations: List[str] = []
        seen: set[str] = set()
        for cid in parsed.cited_chunk_ids:
            if isinstance(cid, str) and cid in allowed_set and cid not in seen:
                seen.add(cid)
                valid_citations.append(cid)

        # Enforce grounding: if model says insufficient OR provides zero valid citations
        if not parsed.sufficient_evidence or not valid_citations:
            return GenerationResult(
                answer=INSUFFICIENT_EVIDENCE_MESSAGE,
                cited_chunk_ids=[],
                sufficient_evidence=False,
                model=self.model,
            )

        answer = parsed.answer.strip()
        if not answer:
            return GenerationResult(
                answer=INSUFFICIENT_EVIDENCE_MESSAGE,
                cited_chunk_ids=[],
                sufficient_evidence=False,
                model=self.model,
            )

        return GenerationResult(
            answer=answer,
            cited_chunk_ids=valid_citations,
            sufficient_evidence=True,
            model=self.model,
        )
