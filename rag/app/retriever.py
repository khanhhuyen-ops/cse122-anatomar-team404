"""Retriever module: question validation, query embedding, FAISS search, dedup & threshold."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Dict, List, Protocol

import numpy as np

from .text_processor import normalize_query
from .vector_store import VectorStore


class QueryEmbedder(Protocol):
    def embed_query(self, text: str) -> np.ndarray: ...


@dataclass
class RetrievedChunk:
    chunk: Dict[str, Any]
    score: float


@dataclass
class RetrievalResult:
    normalized_question: str
    chunks: List[RetrievedChunk]
    max_score: float
    insufficient_evidence: bool


def _fingerprint_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower()).strip()[:200]


class Retriever:
    """Validates questions and retrieves deduplicated, threshold-filtered chunks."""

    def __init__(
        self,
        vector_store: VectorStore,
        embedder: QueryEmbedder,
        *,
        top_k: int = 5,
        similarity_threshold: float = 0.76,
        max_question_length: int = 1000,
    ) -> None:
        self.vector_store = vector_store
        self.embedder = embedder
        self.top_k = top_k
        self.similarity_threshold = similarity_threshold
        self.max_question_length = max_question_length

    def validate_question(self, question: str) -> str:
        if not isinstance(question, str):
            raise ValueError("Câu hỏi phải là chuỗi văn bản hợp lệ.")
        normalized = normalize_query(question)
        if not normalized:
            raise ValueError("Câu hỏi không được để trống.")
        if len(normalized) > self.max_question_length:
            raise ValueError(
                f"Câu hỏi vượt quá giới hạn tối đa {self.max_question_length} ký tự."
            )
        return normalized

    def retrieve(
        self,
        question: str,
        *,
        top_k: int | None = None,
        similarity_threshold: float | None = None,
    ) -> RetrievalResult:
        normalized = self.validate_question(question)
        effective_k = top_k if top_k is not None else self.top_k
        effective_threshold = (
            similarity_threshold
            if similarity_threshold is not None
            else self.similarity_threshold
        )

        if not self.vector_store.is_loaded or self.vector_store.size == 0:
            return RetrievalResult(
                normalized_question=normalized,
                chunks=[],
                max_score=0.0,
                insufficient_evidence=True,
            )

        query_vec = self.embedder.embed_query(normalized)
        fetch_k = min(max(effective_k * 2, effective_k), self.vector_store.size)
        raw_hits = self.vector_store.search(query_vec, top_k=fetch_k)

        seen_ids: set[str] = set()
        seen_fps: set[str] = set()
        deduped: List[RetrievedChunk] = []

        for chunk, score in raw_hits:
            cid = str(chunk.get("chunk_id", ""))
            fp = _fingerprint_text(str(chunk.get("text", "")))
            if cid in seen_ids or fp in seen_fps:
                continue
            seen_ids.add(cid)
            seen_fps.add(fp)
            deduped.append(RetrievedChunk(chunk=chunk, score=score))

        max_score = deduped[0].score if deduped else 0.0
        filtered = [
            item for item in deduped if item.score >= effective_threshold
        ][:effective_k]

        return RetrievalResult(
            normalized_question=normalized,
            chunks=filtered,
            max_score=round(float(max_score), 4),
            insufficient_evidence=len(filtered) == 0,
        )
