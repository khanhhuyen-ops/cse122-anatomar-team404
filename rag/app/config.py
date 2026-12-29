"""Configuration management for the AnatomAR RAG backend."""

from __future__ import annotations

import hashlib
import json
from functools import lru_cache
from pathlib import Path
from typing import List, Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

# Repo root is two levels above rag/app/config.py
RAG_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = RAG_DIR.parent


def _resolve_repo_path(path_value: str | Path) -> Path:
    path = Path(path_value)
    if path.is_absolute():
        return path
    return (REPO_ROOT / path).resolve()


class Settings(BaseSettings):
    """Application settings loaded from environment variables and rag/.env."""

    model_config = SettingsConfigDict(
        env_file=str(RAG_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Secrets & LLM
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    llm_model: str = Field(default="gemini-3.5-flash-lite", alias="LLM_MODEL")
    llm_fallback_model: str = Field(default="gemini-3.1-flash-lite", alias="LLM_FALLBACK_MODEL")

    # Embedding model
    embedding_model: str = Field(
        default="intfloat/multilingual-e5-base", alias="EMBEDDING_MODEL"
    )
    embedding_model_path: str = Field(default="", alias="EMBEDDING_MODEL_PATH")
    embedding_batch_size: int = Field(default=32, alias="EMBEDDING_BATCH_SIZE", ge=1, le=256)

    # Chunking & retrieval
    chunk_size: int = Field(default=400, alias="CHUNK_SIZE", ge=50, le=2000)
    chunk_overlap: int = Field(default=80, alias="CHUNK_OVERLAP", ge=0, le=500)
    top_k: int = Field(default=6, alias="TOP_K", ge=1, le=20)
    candidate_k: int = Field(default=16, alias="CANDIDATE_K", ge=5, le=50)
    similarity_threshold: float = Field(
        default=0.74, alias="SIMILARITY_THRESHOLD", ge=0.0, le=1.0
    )
    fallback_threshold: float = Field(
        default=0.70, alias="FALLBACK_THRESHOLD", ge=0.0, le=1.0
    )
    enable_hybrid: bool = Field(default=True, alias="ENABLE_HYBRID")
    enable_query_expansion: bool = Field(default=True, alias="ENABLE_QUERY_EXPANSION")
    enable_neighbor_expansion: bool = Field(default=True, alias="ENABLE_NEIGHBOR_EXPANSION")
    enable_fallback: bool = Field(default=True, alias="ENABLE_FALLBACK")
    rag_debug: bool = Field(default=False, alias="RAG_DEBUG")
    max_context_chars: int = Field(default=14000, alias="MAX_CONTEXT_CHARS", ge=1000, le=50000)

    # Document & storage paths
    pdf_path: str = Field(
        default="assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf", alias="PDF_PATH"
    )
    index_dir: str = Field(default="rag/storage/index", alias="INDEX_DIR")
    hf_artifact_repo: str = Field(default="", alias="RAG_HF_ARTIFACT_REPO")
    hf_artifact_repo_type: Literal["dataset", "model"] = Field(
        default="dataset", alias="RAG_HF_ARTIFACT_REPO_TYPE"
    )
    hf_artifact_revision: str = Field(default="", alias="RAG_HF_ARTIFACT_REVISION")
    hf_artifact_manifest_sha256: str = Field(default="", alias="RAG_HF_ARTIFACT_MANIFEST_SHA256")
    hf_artifact_token: SecretStr = Field(default=SecretStr(""), alias="RAG_HF_ARTIFACT_TOKEN")
    r2_account_id: str = Field(default="", alias="RAG_R2_ACCOUNT_ID")
    r2_bucket: str = Field(default="", alias="RAG_R2_BUCKET")
    r2_manifest_sha256: str = Field(default="", alias="RAG_R2_ARTIFACT_MANIFEST_SHA256")
    r2_access_key_id: SecretStr = Field(default=SecretStr(""), alias="RAG_R2_ACCESS_KEY_ID")
    r2_secret_access_key: SecretStr = Field(default=SecretStr(""), alias="RAG_R2_SECRET_ACCESS_KEY")
    report_path: str = Field(default="rag/storage/ingestion_report.json", alias="REPORT_PATH")
    document_id: str = Field(default="anatomy-textbook", alias="DOCUMENT_ID")
    document_title: str = Field(
        default="Giải phẫu người — Bộ môn Giải phẫu, Đại học Y Hà Nội (NXB Y học, 2006)",
        alias="DOCUMENT_TITLE",
    )

    # Ingestion options
    enable_ocr_fallback: bool = Field(default=False, alias="ENABLE_OCR_FALLBACK")
    low_text_threshold: int = Field(default=80, alias="LOW_TEXT_THRESHOLD", ge=10, le=500)

    # API & security limits
    max_question_length: int = Field(default=1000, alias="MAX_QUESTION_LENGTH", ge=10, le=4000)
    request_timeout: int = Field(default=30, alias="REQUEST_TIMEOUT", ge=5, le=120)
    allowed_origins: str = Field(
        default=(
            "http://localhost:5500,http://127.0.0.1:5500,"
            "http://localhost:3000,http://127.0.0.1:3000,"
            "http://localhost:8000,http://127.0.0.1:8000,"
            "http://localhost:8080,http://127.0.0.1:8080"
        ),
        alias="ALLOWED_ORIGINS",
    )
    rate_limit_per_minute: int = Field(default=30, alias="RATE_LIMIT_PER_MINUTE", ge=1, le=600)
    supabase_auth_required: bool = Field(default=False, alias="RAG_SUPABASE_AUTH_REQUIRED")
    supabase_url: str = Field(default="", alias="RAG_SUPABASE_URL")
    supabase_publishable_key: str = Field(default="", alias="RAG_SUPABASE_PUBLISHABLE_KEY")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")

    @property
    def resolved_pdf_path(self) -> Path:
        return _resolve_repo_path(self.pdf_path)

    @property
    def resolved_index_dir(self) -> Path:
        return _resolve_repo_path(self.index_dir)

    @property
    def use_hf_artifacts(self) -> bool:
        return bool(self.hf_artifact_repo or self.hf_artifact_revision or self.hf_artifact_manifest_sha256)

    @property
    def use_r2_artifacts(self) -> bool:
        return bool(self.r2_account_id or self.r2_bucket or self.r2_manifest_sha256)

    @property
    def uses_remote_artifacts(self) -> bool:
        return self.use_hf_artifacts or self.use_r2_artifacts

    @property
    def requires_supabase_auth(self) -> bool:
        return self.uses_remote_artifacts or self.supabase_auth_required

    @property
    def resolved_report_path(self) -> Path:
        return _resolve_repo_path(self.report_path)

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    def config_fingerprint(self) -> str:
        """Deterministic hash of ingestion/indexing parameters for rebuild checks."""
        payload = {
            "embedding_model": self.embedding_model,
            "chunk_size": self.chunk_size,
            "chunk_overlap": self.chunk_overlap,
            "document_id": self.document_id,
            "document_title": self.document_title,
            "enable_ocr_fallback": self.enable_ocr_fallback,
            "pipeline_version": "1.0",
        }
        raw = json.dumps(payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
        return hashlib.sha256(raw).hexdigest()[:16]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
