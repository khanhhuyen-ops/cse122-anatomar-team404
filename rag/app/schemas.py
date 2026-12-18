"""Pydantic API schemas for the AnatomAR RAG FastAPI endpoints."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ChatTurn(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str = Field(..., min_length=1, max_length=1000)


class AskRequest(BaseModel):
    question: str = Field(
        ...,
        min_length=1,
        max_length=1000,
        description="Câu hỏi giải phẫu học bằng tiếng Việt hoặc tiếng Anh.",
    )
    top_k: Optional[int] = Field(
        default=None,
        ge=1,
        le=10,
        description="Số đoạn ngữ cảnh tối đa cần truy xuất (tùy chọn).",
    )
    history: Optional[List[ChatTurn]] = Field(
        default=None,
        max_length=6,
        description="Lịch sử hội thoại gần nhất (tối đa 6 lượt) để xử lý câu hỏi nối tiếp.",
    )


class SourceCitation(BaseModel):
    citation_id: int
    chunk_id: str
    document_id: str
    document_title: str
    chapter: Optional[str] = None
    pdf_page: int
    pdf_pages: List[int] = Field(default_factory=list)
    printed_page: Optional[int] = None
    printed_pages: List[int] = Field(default_factory=list)
    score: float
    excerpt: str


class AskResponse(BaseModel):
    status: str
    answer: str
    sufficient_evidence: bool
    sources: List[SourceCitation] = Field(default_factory=list)
    latency_ms: float = 0.0
    metadata: Dict[str, Any] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    status: str
    index_loaded: bool
    embedding_model_loaded: bool
    llm_configured: bool
    chunk_count: int
    embedding_model: str
    llm_model: str


class DocumentInfo(BaseModel):
    document_id: str
    document_title: str
    pdf_filename: str
    chunk_count: int
    total_pdf_pages: Optional[int] = None
    indexed_pages: Optional[int] = None
    sections_covered: Optional[int] = None
    embedding_model: Optional[str] = None
    pdf_sha256: Optional[str] = None
    created_at: Optional[str] = None


class DocumentsResponse(BaseModel):
    documents: List[DocumentInfo] = Field(default_factory=list)
