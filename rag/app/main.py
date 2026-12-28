"""FastAPI application for the AnatomAR RAG chatbot backend."""

from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Deque, Dict, Optional

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, get_settings
from .embeddings import EmbeddingModel, get_embedding_model
from .generator import GeminiGenerator, GeneratorError
from .rag_service import RAGService
from .retriever import Retriever
from .schemas import (
    AskRequest,
    AskResponse,
    DocumentInfo,
    DocumentsResponse,
    HealthResponse,
)
from .vector_store import VectorStore

logger = logging.getLogger("rag.api")


class InMemoryRateLimiter:
    """Simple sliding-window per-IP rate limiter."""

    def __init__(self, max_requests_per_minute: int = 30) -> None:
        self.max_requests = max_requests_per_minute
        self.window_seconds = 60.0
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def allow(self, client_key: str) -> bool:
        now = time.monotonic()
        bucket = self._hits[client_key]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            return False
        bucket.append(now)
        return True


def create_app(
    *,
    settings: Optional[Settings] = None,
    vector_store: Optional[VectorStore] = None,
    embedder: Optional[EmbeddingModel] = None,
    generator: Optional[GeminiGenerator] = None,
    load_on_startup: bool = True,
) -> FastAPI:
    """Create and configure the FastAPI app (supports DI for testing)."""
    cfg = settings or get_settings()
    logging.basicConfig(level=getattr(logging, cfg.log_level.upper(), logging.INFO))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        store = vector_store or VectorStore(cfg.resolved_index_dir)
        emb = embedder
        gen = generator or GeminiGenerator(
            api_key=cfg.gemini_api_key,
            model=cfg.llm_model,
            fallback_model=cfg.llm_fallback_model,
            timeout_seconds=cfg.request_timeout,
        )

        if load_on_startup:
            if not store.is_loaded and store.exists_on_disk():
                try:
                    store.load()
                except Exception as exc:
                    logger.error("Failed to load FAISS index on startup: %s", exc)
            if emb is None:
                try:
                    emb = get_embedding_model(
                        cfg.embedding_model,
                        batch_size=cfg.embedding_batch_size,
                    )
                except Exception as exc:
                    logger.error("Failed to load embedding model on startup: %s", exc)

        app.state.settings = cfg
        app.state.vector_store = store
        app.state.embedder = emb
        app.state.generator = gen
        app.state.rate_limiter = InMemoryRateLimiter(cfg.rate_limit_per_minute)
        app.state.rag_service = (
            RAGService(
                retriever=Retriever(
                    vector_store=store,
                    embedder=emb,
                    top_k=cfg.top_k,
                    candidate_k=cfg.candidate_k,
                    similarity_threshold=cfg.similarity_threshold,
                    fallback_threshold=cfg.fallback_threshold,
                    max_question_length=cfg.max_question_length,
                    enable_hybrid=cfg.enable_hybrid,
                    enable_query_expansion=cfg.enable_query_expansion,
                    enable_neighbor_expansion=cfg.enable_neighbor_expansion,
                    enable_fallback=cfg.enable_fallback,
                ),
                generator=gen,
                max_context_chars=cfg.max_context_chars,
                debug=cfg.rag_debug,
            )
            if emb is not None
            else None
        )
        yield

    app = FastAPI(
        title="AnatomAR RAG API",
        version="1.0.0",
        description="Grounded anatomy textbook QA API powered by FAISS, E5 embeddings, and Gemini.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled API exception: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Đã xảy ra lỗi nội bộ trên máy chủ. Vui lòng thử lại sau."},
        )

    @app.get("/api/rag/health", response_model=HealthResponse)
    async def health(request: Request) -> HealthResponse:
        store: VectorStore = request.app.state.vector_store
        emb = request.app.state.embedder
        gen: GeminiGenerator = request.app.state.generator
        cur_cfg: Settings = request.app.state.settings

        index_ok = bool(store and store.is_loaded)
        emb_ok = emb is not None
        llm_ok = bool(gen and gen.is_configured)
        overall = "ok" if (index_ok and emb_ok) else "degraded"

        return HealthResponse(
            status=overall,
            index_loaded=index_ok,
            embedding_model_loaded=emb_ok,
            llm_configured=llm_ok,
            chunk_count=store.size if store else 0,
            embedding_model=cur_cfg.embedding_model,
            llm_model=cur_cfg.llm_model,
        )

    @app.get("/api/rag/documents", response_model=DocumentsResponse)
    async def list_documents(request: Request) -> DocumentsResponse:
        store: VectorStore = request.app.state.vector_store
        manifest = store.manifest if (store and store.manifest) else (
            store.read_manifest() if store else None
        )
        if not manifest:
            return DocumentsResponse(documents=[])

        doc_info = DocumentInfo(
            document_id=str(manifest.get("document_id", "anatomy-textbook")),
            document_title=str(manifest.get("document_title", "Giải phẫu người")),
            pdf_filename=str(manifest.get("pdf_filename", "")),
            chunk_count=int(manifest.get("chunk_count", 0)),
            total_pdf_pages=manifest.get("total_pdf_pages"),
            indexed_pages=manifest.get("indexed_pages"),
            sections_covered=manifest.get("sections_covered"),
            embedding_model=manifest.get("embedding_model"),
            pdf_sha256=manifest.get("pdf_sha256"),
            created_at=manifest.get("created_at"),
        )
        return DocumentsResponse(documents=[doc_info])

    @app.post("/api/rag/ask", response_model=AskResponse)
    async def ask(payload: AskRequest, request: Request) -> AskResponse:
        limiter: InMemoryRateLimiter = request.app.state.rate_limiter
        client_ip = request.client.host if request.client else "unknown"
        if not limiter.allow(client_ip):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.",
            )

        service: Optional[RAGService] = request.app.state.rag_service
        store: VectorStore = request.app.state.vector_store
        if service is None or not store.is_loaded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Kho tri thức RAG chưa sẵn sàng. Vui lòng chạy script ingest trước.",
            )

        try:
            history = (
                [{"role": turn.role, "content": turn.content} for turn in payload.history]
                if payload.history
                else None
            )
            return service.ask(payload.question, top_k=payload.top_k, history=history)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from None
        except GeneratorError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from None

    return app


app = create_app()
