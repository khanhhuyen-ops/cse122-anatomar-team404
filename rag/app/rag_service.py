"""RAG orchestration service: retrieve -> context -> generate -> verify & map sources."""

from __future__ import annotations

import time
from typing import Dict, List, Optional

from .generator import GeminiGenerator
from .prompts import INSUFFICIENT_EVIDENCE_MESSAGE, build_context_block
from .retriever import RetrievedChunk, Retriever
from .schemas import AskResponse, SourceCitation


def _make_excerpt(text: str, max_chars: int = 260) -> str:
    compact = " ".join(text.split())
    if len(compact) <= max_chars:
        return compact
    return compact[: max_chars - 1].rstrip() + "…"


class RAGService:
    """End-to-end grounded RAG QA pipeline."""

    def __init__(
        self,
        *,
        retriever: Retriever,
        generator: GeminiGenerator,
        max_context_chars: int = 12000,
    ) -> None:
        self.retriever = retriever
        self.generator = generator
        self.max_context_chars = max_context_chars

    def ask(self, question: str, *, top_k: Optional[int] = None) -> AskResponse:
        started = time.perf_counter()
        retrieval = self.retriever.retrieve(question, top_k=top_k)

        if retrieval.insufficient_evidence or not retrieval.chunks:
            latency_ms = round((time.perf_counter() - started) * 1000, 1)
            return AskResponse(
                status="insufficient_evidence",
                answer=INSUFFICIENT_EVIDENCE_MESSAGE,
                sufficient_evidence=False,
                sources=[],
                latency_ms=latency_ms,
                metadata={
                    "model": self.generator.model,
                    "retrieved_chunks": 0,
                    "max_score": retrieval.max_score,
                    "latency_ms": latency_ms,
                },
            )

        chunk_dicts = [item.chunk for item in retrieval.chunks]
        score_by_id: Dict[str, float] = {
            item.chunk["chunk_id"]: round(float(item.score), 4)
            for item in retrieval.chunks
        }
        chunk_by_id: Dict[str, RetrievedChunk] = {
            item.chunk["chunk_id"]: item for item in retrieval.chunks
        }

        context_block, included_chunks = build_context_block(
            chunk_dicts,
            max_context_chars=self.max_context_chars,
        )
        allowed_ids = [c["chunk_id"] for c in included_chunks]

        generation = self.generator.generate(
            question=retrieval.normalized_question,
            context_block=context_block,
            allowed_chunk_ids=allowed_ids,
        )

        # Map citations strictly from real vector-store chunk metadata (never LLM page numbers)
        sources: List[SourceCitation] = []
        if generation.sufficient_evidence:
            for cid in generation.cited_chunk_ids:
                item = chunk_by_id.get(cid)
                if item is None:
                    continue
                meta = item.chunk
                sources.append(
                    SourceCitation(
                        citation_id=len(sources) + 1,
                        chunk_id=meta["chunk_id"],
                        document_id=meta["document_id"],
                        document_title=meta["document_title"],
                        chapter=meta.get("chapter"),
                        pdf_page=int(meta["pdf_page"]),
                        pdf_pages=[int(p) for p in meta.get("pdf_pages", [meta["pdf_page"]])],
                        printed_page=(
                            int(meta["printed_page"])
                            if meta.get("printed_page") is not None
                            else None
                        ),
                        printed_pages=[
                            int(p) for p in meta.get("printed_pages", []) if p is not None
                        ],
                        score=score_by_id.get(cid, round(float(item.score), 4)),
                        excerpt=_make_excerpt(str(meta.get("text", ""))),
                    )
                )

        if not sources:
            # Final guardrail: never return sufficient_evidence=True without verified sources
            latency_ms = round((time.perf_counter() - started) * 1000, 1)
            return AskResponse(
                status="insufficient_evidence",
                answer=INSUFFICIENT_EVIDENCE_MESSAGE,
                sufficient_evidence=False,
                sources=[],
                latency_ms=latency_ms,
                metadata={
                    "model": generation.model,
                    "retrieved_chunks": len(included_chunks),
                    "max_score": retrieval.max_score,
                    "latency_ms": latency_ms,
                },
            )

        latency_ms = round((time.perf_counter() - started) * 1000, 1)
        return AskResponse(
            status="answered",
            answer=generation.answer,
            sufficient_evidence=True,
            sources=sources,
            latency_ms=latency_ms,
            metadata={
                "model": generation.model,
                "retrieved_chunks": len(included_chunks),
                "cited_chunks": len(sources),
                "max_score": retrieval.max_score,
                "latency_ms": latency_ms,
            },
        )
