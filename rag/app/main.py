"""FastAPI application for the AnatomAR RAG chatbot backend."""

from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import AsyncExitStack, asynccontextmanager
from functools import partial
from typing import Deque, Dict, Optional

import anyio
import httpx
from fastapi import FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .artifacts import load_remote_artifacts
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
from .supabase_auth import supabase_user_endpoint, verify_user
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
    auth_transport: httpx.AsyncBaseTransport | None = None,
) -> FastAPI:
    """Create and configure the FastAPI app (supports DI for testing)."""
    cfg = settings or get_settings()
    logging.basicConfig(level=getattr(logging, cfg.log_level.upper(), logging.INFO))
    auth_endpoint = (
        supabase_user_endpoint(cfg.supabase_url, cfg.supabase_publishable_key)
        if cfg.requires_supabase_auth else None
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        store = vector_store
        if store is None and not cfg.uses_remote_artifacts:
            store = VectorStore(cfg.resolved_index_dir)
        emb = embedder
        gen = generator or GeminiGenerator(
            api_key=cfg.gemini_api_key,
            model=cfg.llm_model,
            fallback_model=cfg.llm_fallback_model,
            timeout_seconds=cfg.request_timeout,
        )

        if load_on_startup:
            try:
                if store is None and cfg.uses_remote_artifacts:
                    store = load_remote_artifacts(cfg)
                elif store is not None and not store.is_loaded and store.exists_on_disk():
                    store.load()
            except Exception as exc:
                logger.error("Failed to load RAG index on startup: %s", type(exc).__name__)
            if emb is None and (not cfg.uses_remote_artifacts or store is not None):
                try:
                    emb = get_embedding_model(
                        cfg.embedding_model,
                        batch_size=cfg.embedding_batch_size,
                        model_path=cfg.embedding_model_path,
                    )
                except Exception as exc:
                    logger.error("Failed to load embedding model on startup: %s", type(exc).__name__)

        if (
            cfg.uses_remote_artifacts
            and store is not None
            and store.index is not None
            and emb is not None
            and store.index.d != emb.dimension
        ):
            logger.error("RAG embedding dimension does not match the private artifact index")
            emb = None

        app.state.settings = cfg
        app.state.vector_store = store
        app.state.embedder = emb
        app.state.generator = gen
        app.state.rate_limiter = InMemoryRateLimiter(cfg.rate_limit_per_minute)
        app.state.ask_limiter = anyio.CapacityLimiter(1)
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
            if emb is not None and store is not None
            else None
        )
        async with AsyncExitStack() as clients:
            app.state.auth_client = (
                await clients.enter_async_context(httpx.AsyncClient(
                    transport=auth_transport,
                    timeout=min(cfg.request_timeout, 5),
                    follow_redirects=False,
                    trust_env=False,
                ))
                if auth_endpoint else None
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

    async def authenticated_id(request: Request) -> str | None:
        if not cfg.requires_supabase_auth:
            return None
        if auth_endpoint is None:
            raise HTTPException(status_code=503, detail="Dịch vụ đăng nhập chưa được cấu hình.")
        return await verify_user(
            request.app.state.auth_client,
            auth_endpoint,
            cfg.supabase_publishable_key,
            request.headers.get("Authorization"),
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled API exception: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Đã xảy ra lỗi nội bộ trên máy chủ. Vui lòng thử lại sau."},
        )

    @app.get("/health", response_model=HealthResponse, include_in_schema=False)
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

    @app.get("/ready", response_model=HealthResponse, include_in_schema=False)
    @app.get("/api/rag/ready", response_model=HealthResponse)
    async def ready(request: Request, response: Response) -> HealthResponse:
        state = await health(request)
        if (
            state.status != "ok"
            or not state.llm_configured
            or (cfg.requires_supabase_auth and auth_endpoint is None)
        ):
            response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
            state.status = "degraded"
        return state

    @app.get("/api/rag/documents", response_model=DocumentsResponse)
    async def list_documents(request: Request) -> DocumentsResponse:
        await authenticated_id(request)
        store: VectorStore | None = request.app.state.vector_store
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
        if not limiter.allow(f"ip:{client_ip}"):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.",
            )

        user_id = await authenticated_id(request)
        if user_id is not None and not limiter.allow(f"user:{user_id}"):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.",
            )

        service: Optional[RAGService] = request.app.state.rag_service
        store: VectorStore | None = request.app.state.vector_store
        if service is None or store is None or not store.is_loaded:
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
            return await anyio.to_thread.run_sync(
                partial(service.ask, payload.question, top_k=payload.top_k, history=history),
                limiter=request.app.state.ask_limiter,
            )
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
