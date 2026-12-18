"""Hybrid Retriever: Query Understanding + Multi-Query Dense (FAISS) + Sparse (BM25) + RRF + Fallback + Neighbor Expansion."""

from __future__ import annotations

import logging
import re
import time
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Protocol, Sequence, Tuple

import numpy as np

from .query_processor import ProcessedQuery, process_query
from .sparse_index import BM25Index
from .text_processor import normalize_query
from .vector_store import VectorStore

logger = logging.getLogger(__name__)

_MCQ_CHAPTER_MARKER = "bộ câu hỏi trắc nghiệm"


class QueryEmbedder(Protocol):
    def embed_query(self, text: str) -> np.ndarray: ...


@dataclass
class RetrievedChunk:
    chunk: Dict[str, Any]
    score: float
    dense_score: float = 0.0
    bm25_score: float = 0.0
    rrf_score: float = 0.0
    is_neighbor: bool = False


@dataclass
class RetrievalResult:
    normalized_question: str
    chunks: List[RetrievedChunk]
    max_score: float
    insufficient_evidence: bool
    standalone_query: str = ""
    expanded_queries: List[str] = field(default_factory=list)
    retrieval_method: str = "hybrid_rrf"
    fallback_used: bool = False
    debug: Dict[str, Any] = field(default_factory=dict)


def _fingerprint_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower()).strip()[:200]


def _is_mcq_chunk(chunk: Dict[str, Any]) -> bool:
    chapter = str(chunk.get("chapter") or "").lower()
    return _MCQ_CHAPTER_MARKER in chapter


class Retriever:
    """Hybrid retriever combining Dense FAISS, Sparse BM25, Multi-Query RRF, Fallback & Neighbor Expansion."""

    def __init__(
        self,
        vector_store: VectorStore,
        embedder: QueryEmbedder,
        *,
        top_k: int = 6,
        candidate_k: int = 16,
        similarity_threshold: float = 0.74,
        fallback_threshold: float = 0.70,
        max_question_length: int = 1000,
        enable_hybrid: bool = True,
        enable_query_expansion: bool = True,
        enable_neighbor_expansion: bool = True,
        enable_fallback: bool = True,
        rrf_k: int = 60,
    ) -> None:
        self.vector_store = vector_store
        self.embedder = embedder
        self.top_k = top_k
        self.candidate_k = candidate_k
        self.similarity_threshold = similarity_threshold
        self.fallback_threshold = fallback_threshold
        self.max_question_length = max_question_length
        self.enable_hybrid = enable_hybrid
        self.enable_query_expansion = enable_query_expansion
        self.enable_neighbor_expansion = enable_neighbor_expansion
        self.enable_fallback = enable_fallback
        self.rrf_k = rrf_k

        self._bm25: Optional[BM25Index] = None
        self._bm25_size: int = -1
        self._id_to_index: Dict[str, int] = {}

    def _ensure_sparse_index(self) -> Optional[BM25Index]:
        if not self.enable_hybrid or not self.vector_store.is_loaded:
            return None
        meta = self.vector_store.metadata
        if self._bm25 is None or self._bm25_size != len(meta):
            idx = BM25Index()
            idx.build(meta)
            self._bm25 = idx
            self._bm25_size = len(meta)
            self._id_to_index = {
                str(c.get("chunk_id", "")): i for i, c in enumerate(meta)
            }
        return self._bm25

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

    def _run_fusion_pass(
        self,
        queries: Sequence[Tuple[str, float]],
        *,
        bm25: Optional[BM25Index],
        fetch_k: int,
    ) -> List[RetrievedChunk]:
        """Run multi-query dense + BM25 search and fuse via weighted Reciprocal Rank Fusion."""
        rrf_scores: Dict[str, float] = {}
        dense_scores: Dict[str, float] = {}
        bm25_scores: Dict[str, float] = {}
        chunk_by_id: Dict[str, Dict[str, Any]] = {}

        for query_text, weight in queries:
            # 1. Dense search (FAISS)
            query_vec = self.embedder.embed_query(query_text)
            dense_hits = self.vector_store.search(query_vec, top_k=fetch_k)
            for rank, (chunk, score) in enumerate(dense_hits, start=1):
                cid = str(chunk.get("chunk_id", ""))
                if not cid:
                    continue
                chunk_by_id[cid] = chunk
                dense_scores[cid] = max(dense_scores.get(cid, -1.0), float(score))
                rrf_scores[cid] = rrf_scores.get(cid, 0.0) + weight * (1.0 / (self.rrf_k + rank))

            # 2. Sparse search (BM25)
            if bm25 is not None and bm25.size > 0:
                sparse_hits = bm25.search(query_text, top_k=fetch_k)
                meta = self.vector_store.metadata
                for rank, (doc_idx, score) in enumerate(sparse_hits, start=1):
                    if doc_idx < 0 or doc_idx >= len(meta):
                        continue
                    chunk = meta[doc_idx]
                    cid = str(chunk.get("chunk_id", ""))
                    if not cid:
                        continue
                    chunk_by_id[cid] = chunk
                    bm25_scores[cid] = max(bm25_scores.get(cid, 0.0), float(score))
                    # Slightly lower weight for sparse so dense semantic signal remains primary
                    rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (weight * 0.85) * (
                        1.0 / (self.rrf_k + rank)
                    )

        # Lightly downweight MCQ bank chunks if non-MCQ chunks are present
        has_non_mcq = any(not _is_mcq_chunk(c) for c in chunk_by_id.values())
        ranked: List[RetrievedChunk] = []
        seen_fps: set[str] = set()

        ordered_ids = sorted(
            chunk_by_id.keys(),
            key=lambda cid: (
                rrf_scores.get(cid, 0.0) * (0.55 if has_non_mcq and _is_mcq_chunk(chunk_by_id[cid]) else 1.0),
                dense_scores.get(cid, 0.0),
            ),
            reverse=True,
        )

        for cid in ordered_ids:
            chunk = chunk_by_id[cid]
            fp = _fingerprint_text(str(chunk.get("text", "")))
            if fp in seen_fps:
                continue
            seen_fps.add(fp)
            d_score = max(0.0, dense_scores.get(cid, 0.0))
            b_score = bm25_scores.get(cid, 0.0)
            r_score = rrf_scores.get(cid, 0.0)
            # Keep `score` as dense cosine similarity when available for backward-compatible threshold/telemetry
            ranked.append(
                RetrievedChunk(
                    chunk=chunk,
                    score=round(d_score, 4),
                    dense_score=round(d_score, 4),
                    bm25_score=round(b_score, 4),
                    rrf_score=round(r_score, 6),
                )
            )
        return ranked

    def _expand_neighbors(
        self,
        selected: List[RetrievedChunk],
        *,
        max_total: int,
    ) -> Tuple[List[RetrievedChunk], List[str]]:
        """Attach immediate next/prev chunk in the same chapter for the top 2 hits when budget allows."""
        if not self.enable_neighbor_expansion or not selected or len(selected) >= max_total:
            return selected, []

        meta = self.vector_store.metadata
        if not meta:
            return selected, []
        if not self._id_to_index:
            self._id_to_index = {str(c.get("chunk_id", "")): i for i, c in enumerate(meta)}

        seen_ids = {str(item.chunk.get("chunk_id", "")) for item in selected}
        expanded = list(selected)
        added_ids: List[str] = []

        for anchor in selected[:2]:
            if len(expanded) >= max_total:
                break
            cid = str(anchor.chunk.get("chunk_id", ""))
            idx = self._id_to_index.get(cid)
            if idx is None:
                continue
            anchor_chapter = anchor.chunk.get("chapter")
            anchor_page = anchor.chunk.get("pdf_page")
            if _is_mcq_chunk(anchor.chunk):
                continue
            for offset in (1, -1):
                if len(expanded) >= max_total:
                    break
                n_idx = idx + offset
                if n_idx < 0 or n_idx >= len(meta):
                    continue
                neighbor = meta[n_idx]
                ncid = str(neighbor.get("chunk_id", ""))
                if not ncid or ncid in seen_ids:
                    continue
                if neighbor.get("chapter") != anchor_chapter:
                    continue
                n_page = neighbor.get("pdf_page")
                if anchor_page is not None and n_page is not None and abs(int(n_page) - int(anchor_page)) > 1:
                    continue
                seen_ids.add(ncid)
                added_ids.append(ncid)
                expanded.append(
                    RetrievedChunk(
                        chunk=neighbor,
                        score=round(max(0.0, anchor.score - 0.02), 4),
                        dense_score=round(max(0.0, anchor.dense_score - 0.02), 4),
                        bm25_score=0.0,
                        rrf_score=round(anchor.rrf_score * 0.5, 6),
                        is_neighbor=True,
                    )
                )
        return expanded, added_ids

    def retrieve(
        self,
        question: str,
        *,
        top_k: int | None = None,
        similarity_threshold: float | None = None,
        history: Optional[Sequence[Dict[str, str]]] = None,
    ) -> RetrievalResult:
        t0 = time.perf_counter()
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
                standalone_query=normalized,
                chunks=[],
                max_score=0.0,
                insufficient_evidence=True,
                debug={"refusal_reason": "empty_or_unloaded_index"},
            )

        processed: ProcessedQuery = (
            process_query(normalized, history=history)
            if self.enable_query_expansion
            else ProcessedQuery(
                original_query=question,
                normalized_query=normalized,
                standalone_query=normalized,
                ascii_query=normalized.lower(),
            )
        )

        bm25 = self._ensure_sparse_index()
        fetch_k = min(max(self.candidate_k, effective_k * 2), self.vector_store.size)

        # Pass 1: Standalone query (+ original if resolved via history) + domain expansions
        pass1_queries: List[Tuple[str, float]] = [(processed.standalone_query, 1.0)]
        if processed.standalone_query != processed.normalized_query:
            pass1_queries.append((processed.normalized_query, 0.7))
        for exp in processed.expanded_queries:
            pass1_queries.append((exp, 0.65))

        candidates = self._run_fusion_pass(pass1_queries, bm25=bm25, fetch_k=fetch_k)
        max_score = max((item.dense_score for item in candidates), default=0.0)

        dropped: List[Dict[str, Any]] = []
        filtered: List[RetrievedChunk] = []
        for item in candidates:
            # Accept chunk if dense similarity passes threshold OR it has strong BM25 lexical match + reasonable dense score
            strong_lexical = item.bm25_score >= 8.0 and item.dense_score >= max(0.0, effective_threshold - 0.06)
            if item.dense_score >= effective_threshold or strong_lexical:
                filtered.append(item)
            else:
                dropped.append(
                    {
                        "chunk_id": item.chunk.get("chunk_id"),
                        "pdf_page": item.chunk.get("pdf_page"),
                        "dense_score": item.dense_score,
                        "bm25_score": item.bm25_score,
                        "reason": f"below_threshold({effective_threshold})",
                    }
                )

        selected = filtered[:effective_k]
        fallback_used = False

        # Pass 2 (Fallback Retrieval): triggered only if Pass 1 found nothing or very weak support,
        # and only when similarity_threshold wasn't explicitly forced above 0.9 by caller.
        if (
            self.enable_fallback
            and not selected
            and similarity_threshold is None
            and processed.keywords
        ):
            fallback_used = True
            keyword_query = " ".join(processed.keywords)
            fallback_queries: List[Tuple[str, float]] = [(keyword_query, 1.0)]
            if processed.expanded_queries:
                fallback_queries.append((processed.expanded_queries[0], 0.85))
            fb_candidates = self._run_fusion_pass(
                fallback_queries,
                bm25=bm25,
                fetch_k=min(fetch_k + 8, self.vector_store.size),
            )
            fb_floor = min(self.fallback_threshold, effective_threshold)
            fb_filtered = [
                item
                for item in fb_candidates
                if (item.dense_score >= fb_floor and item.bm25_score >= 4.0)
                or item.dense_score >= effective_threshold
            ][:effective_k]
            if fb_filtered:
                selected = fb_filtered
                max_score = max(max_score, max((i.dense_score for i in fb_filtered), default=0.0))

        # Expand adjacent same-chapter neighbor chunks for top hits (up to effective_k + 2 total context chunks)
        neighbor_ids: List[str] = []
        if selected:
            selected, neighbor_ids = self._expand_neighbors(
                selected,
                max_total=min(effective_k + 2, 8),
            )

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        method = "hybrid_rrf" if bm25 is not None else "dense_only"
        refusal_reason = None if selected else f"no_chunks_passed_threshold(max_dense={max_score:.4f})"

        debug_info: Dict[str, Any] = {
            "original_query": question,
            "normalized_query": normalized,
            "standalone_query": processed.standalone_query,
            "expanded_queries": processed.expanded_queries,
            "used_history": processed.used_history,
            "retrieval_method": method,
            "fallback_used": fallback_used,
            "neighbor_expanded_ids": neighbor_ids,
            "effective_threshold": effective_threshold,
            "max_dense_score": round(float(max_score), 4),
            "selected_chunks": [
                {
                    "chunk_id": item.chunk.get("chunk_id"),
                    "chapter": item.chunk.get("chapter"),
                    "pdf_page": item.chunk.get("pdf_page"),
                    "printed_page": item.chunk.get("printed_page"),
                    "dense_score": item.dense_score,
                    "bm25_score": item.bm25_score,
                    "rrf_score": item.rrf_score,
                    "is_neighbor": item.is_neighbor,
                }
                for item in selected
            ],
            "dropped_chunks": dropped[:5],
            "retrieval_latency_ms": elapsed_ms,
            "refusal_reason": refusal_reason,
        }

        logger.debug("RAG retrieval debug: %s", debug_info)

        return RetrievalResult(
            normalized_question=normalized,
            standalone_query=processed.standalone_query,
            expanded_queries=processed.expanded_queries,
            chunks=selected,
            max_score=round(float(max_score), 4),
            insufficient_evidence=len(selected) == 0,
            retrieval_method=method,
            fallback_used=fallback_used,
            debug=debug_info,
        )
