"""Integration tests for FastAPI endpoints (/api/rag/health, /documents, /ask)."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

from rag.app.config import Settings
from rag.app.generator import GeminiGenerator, GeneratorError
from rag.app.main import create_app
from rag.app.prompts import INSUFFICIENT_EVIDENCE_MESSAGE
from rag.app.vector_store import VectorStore


def _make_loaded_store(tmp_path: Path, fake_embedder) -> VectorStore:
    chunks = [
        {
            "chunk_id": "chunk_0001",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 20 · Tim và hệ bạch huyết",
            "pdf_page": 218,
            "pdf_pages": [218],
            "printed_page": 214,
            "printed_pages": [214],
            "text": "Tim nằm trong lồng ngực giữa hai phổi trên cơ hoành có bốn buồng.",
        },
        {
            "chunk_id": "chunk_0002",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 27 · Thận và niệu quản",
            "pdf_page": 286,
            "pdf_pages": [286],
            "printed_page": 282,
            "printed_pages": [282],
            "text": "Hai thận nằm sau phúc mạc hai bên cột sống thắt lưng bài tiết nước tiểu.",
        },
    ]
    vectors = fake_embedder.embed_passages([c["text"] for c in chunks])
    store = VectorStore(tmp_path / "idx")
    store.build(
        vectors,
        chunks,
        manifest_info={
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "pdf_filename": "Giai Phau Nguoi-DH Y HN - virad.org.pdf",
            "pdf_sha256": "deadbeef" * 8,
            "config_fingerprint": "cfg123",
            "total_pdf_pages": 516,
            "indexed_pages": 506,
            "sections_covered": 45,
            "embedding_model": fake_embedder.model_name,
        },
    )
    store.save()
    return store


def test_health_and_documents_when_loaded(tmp_path: Path, fake_embedder) -> None:
    store = _make_loaded_store(tmp_path, fake_embedder)
    cfg = Settings(
        GEMINI_API_KEY="",
        INDEX_DIR=str(tmp_path / "idx"),
        SIMILARITY_THRESHOLD=0.2,
    )
    gen = GeminiGenerator(api_key="", raw_caller=lambda _s, _u: "{}")
    app = create_app(settings=cfg, vector_store=store, embedder=fake_embedder, generator=gen, load_on_startup=False)

    with TestClient(app) as client:
        h = client.get("/api/rag/health")
        assert h.status_code == 200
        body = h.json()
        assert body["status"] == "ok"
        assert body["index_loaded"] is True
        assert body["embedding_model_loaded"] is True
        assert body["chunk_count"] == 2

        d = client.get("/api/rag/documents")
        assert d.status_code == 200
        docs = d.json()["documents"]
        assert len(docs) == 1
        assert docs[0]["document_id"] == "anatomy-textbook"
        assert docs[0]["chunk_count"] == 2


def test_missing_index_returns_degraded_and_503(tmp_path: Path, fake_embedder) -> None:
    empty_store = VectorStore(tmp_path / "missing_idx")
    cfg = Settings(GEMINI_API_KEY="", INDEX_DIR=str(tmp_path / "missing_idx"))
    gen = GeminiGenerator(api_key="", raw_caller=lambda _s, _u: "{}")
    app = create_app(
        settings=cfg,
        vector_store=empty_store,
        embedder=fake_embedder,
        generator=gen,
        load_on_startup=False,
    )

    with TestClient(app) as client:
        h = client.get("/api/rag/health")
        assert h.status_code == 200
        assert h.json()["status"] == "degraded"
        assert h.json()["index_loaded"] is False

        d = client.get("/api/rag/documents")
        assert d.status_code == 200
        assert d.json()["documents"] == []

        ask = client.post("/api/rag/ask", json={"question": "Tim nằm ở đâu?"})
        assert ask.status_code == 503


def test_ask_endpoint_validation_grounding_and_errors(tmp_path: Path, fake_embedder) -> None:
    store = _make_loaded_store(tmp_path, fake_embedder)
    cfg = Settings(
        GEMINI_API_KEY="SUPER_SECRET_TEST_KEY_DO_NOT_LEAK",
        INDEX_DIR=str(tmp_path / "idx"),
        SIMILARITY_THRESHOLD=0.2,
        MAX_QUESTION_LENGTH=100,
    )

    def ok_caller(_s: str, _u: str) -> str:
        return json.dumps(
            {
                "answer": "Tim nằm trong lồng ngực giữa hai phổi [1].",
                "cited_chunk_ids": ["chunk_0001"],
                "sufficient_evidence": True,
            },
            ensure_ascii=False,
        )

    gen = GeminiGenerator(api_key="", raw_caller=ok_caller)
    app = create_app(settings=cfg, vector_store=store, embedder=fake_embedder, generator=gen, load_on_startup=False)

    with TestClient(app) as client:
        # Empty string -> 422 Pydantic validation
        assert client.post("/api/rag/ask", json={"question": ""}).status_code == 422
        # Whitespace only -> 400 Retriever validation
        assert client.post("/api/rag/ask", json={"question": "   "}).status_code == 400
        # Too long (>1000 schema limit) -> 422
        assert client.post("/api/rag/ask", json={"question": "a" * 1001}).status_code == 422
        # Exceeds MAX_QUESTION_LENGTH (100) -> 400
        assert client.post("/api/rag/ask", json={"question": "a" * 105}).status_code == 400

        # Valid grounded question
        ok = client.post("/api/rag/ask", json={"question": "Tim nằm trong lồng ngực giữa hai phổi"})
        assert ok.status_code == 200
        data = ok.json()
        assert data["sufficient_evidence"] is True
        assert len(data["sources"]) == 1
        assert data["sources"][0]["pdf_page"] == 218

        # Out of scope
        oos = client.post("/api/rag/ask", json={"question": "Bitcoin price today weather Tokyo"})
        assert oos.status_code == 200
        assert oos.json()["sufficient_evidence"] is False
        assert oos.json()["answer"] == INSUFFICIENT_EVIDENCE_MESSAGE
        assert oos.json()["sources"] == []


def test_ask_llm_error_does_not_leak_api_key_or_traceback(tmp_path: Path, fake_embedder) -> None:
    store = _make_loaded_store(tmp_path, fake_embedder)
    secret = "AIzaSyFAKE_SECRET_KEY_123456789"
    cfg = Settings(
        GEMINI_API_KEY=secret,
        INDEX_DIR=str(tmp_path / "idx"),
        SIMILARITY_THRESHOLD=0.1,
    )

    def failing_caller(_s: str, _u: str) -> str:
        raise GeneratorError("Không thể kết nối tới mô hình ngôn ngữ vào lúc này.")

    gen = GeminiGenerator(api_key=secret, raw_caller=failing_caller)
    app = create_app(settings=cfg, vector_store=store, embedder=fake_embedder, generator=gen, load_on_startup=False)

    with TestClient(app) as client:
        resp = client.post("/api/rag/ask", json={"question": "Tim nằm trong lồng ngực giữa hai phổi"})
        assert resp.status_code == 502
        assert secret not in resp.text
        assert "Traceback" not in resp.text


def test_rate_limit_enforced(tmp_path: Path, fake_embedder) -> None:
    store = _make_loaded_store(tmp_path, fake_embedder)
    cfg = Settings(
        GEMINI_API_KEY="",
        INDEX_DIR=str(tmp_path / "idx"),
        SIMILARITY_THRESHOLD=0.5,
        RATE_LIMIT_PER_MINUTE=2,
    )
    gen = GeminiGenerator(api_key="", raw_caller=lambda _s, _u: "{}")
    app = create_app(settings=cfg, vector_store=store, embedder=fake_embedder, generator=gen, load_on_startup=False)

    with TestClient(app) as client:
        assert client.post("/api/rag/ask", json={"question": "Out of scope 1"}).status_code == 200
        assert client.post("/api/rag/ask", json={"question": "Out of scope 2"}).status_code == 200
        third = client.post("/api/rag/ask", json={"question": "Out of scope 3"})
        assert third.status_code == 429
