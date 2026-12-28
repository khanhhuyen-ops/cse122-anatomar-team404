"""Unit and integration tests for query processing, BM25 sparse index, hybrid RRF, fallback & history."""

from __future__ import annotations

import json

from fastapi.testclient import TestClient

from rag.app.config import Settings
from rag.app.generator import GeminiGenerator
from rag.app.main import create_app
from rag.app.query_processor import process_query, strip_diacritics
from rag.app.retriever import Retriever
from rag.app.sparse_index import BM25Index


def test_strip_diacritics_and_synonym_expansion():
    assert strip_diacritics("Đại não & Tủy sống") == "dai nao & tuy song"

    pq = process_query("Tim có mấy ngăn?")
    assert pq.normalized_query == "Tim có mấy ngăn?"
    assert pq.standalone_query == "Tim có mấy ngăn?"
    assert pq.expanded_queries, "Should expand colloquial 'mấy ngăn' to buồng tim / tâm nhĩ tâm thất"
    joined = " ".join(pq.expanded_queries).lower()
    assert "tâm nhĩ" in joined or "buồng tim" in joined


def test_unaccented_query_understanding():
    pq = process_query("nao co nhung thanh phan nao")
    assert pq.expanded_queries
    joined = " ".join(pq.expanded_queries).lower()
    assert "đại não" in joined or "thân não" in joined


def test_followup_resolution_from_history():
    history = [
        {"role": "user", "content": "Gan nằm ở đâu trong ổ bụng?"},
        {"role": "assistant", "content": "Gan nằm ở tầng trên mạc treo kết tràng ngang."},
    ]
    pq = process_query("Nó có chức năng gì?", history=history)
    assert pq.used_history is True
    assert "gan" in strip_diacritics(pq.standalone_query)
    assert pq.expanded_queries


def test_bm25_matches_unaccented_and_vietnamese_bigrams():
    chunks = [
        {
            "chunk_id": "c1",
            "chapter": "Bài 20 · Tim và hệ bạch huyết",
            "text": "Tim được ngăn thành hai nửa, mỗi nửa gồm một tâm nhĩ và một tâm thất.",
        },
        {
            "chunk_id": "c2",
            "chapter": "Bài 24 · Gan",
            "text": "Gan thực hiện rất nhiều hoạt động chuyển hóa cần thiết cho nội môi.",
        },
    ]
    bm25 = BM25Index()
    bm25.build(chunks)

    hits = bm25.search("tim tam nhi tam that", top_k=2)
    assert hits and hits[0][0] == 0

    hits_liver = bm25.search("chuc nang chuyen hoa noi moi gan", top_k=2)
    assert hits_liver and hits_liver[0][0] == 1


def _build_test_store(tmp_path, fake_embedder):
    from rag.app.vector_store import VectorStore

    chunks = [
        {
            "chunk_id": "chunk_0001",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 20 · Tim và hệ bạch huyết",
            "pdf_page": 220,
            "pdf_pages": [220],
            "printed_page": 216,
            "printed_pages": [216],
            "text": "Tim được ngăn thành hai nửa trái và phải, mỗi nửa gồm một tâm nhĩ và một tâm thất.",
        },
        {
            "chunk_id": "chunk_0002",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 20 · Tim và hệ bạch huyết",
            "pdf_page": 221,
            "pdf_pages": [221],
            "printed_page": 217,
            "printed_pages": [217],
            "text": "Tim được cấu tạo bằng ba lớp từ ngoài vào: ngoại tâm mạc, cơ tim và nội tâm mạc.",
        },
        {
            "chunk_id": "chunk_0003",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bộ câu hỏi trắc nghiệm trong sách",
            "pdf_page": 512,
            "pdf_pages": [512],
            "printed_page": 508,
            "printed_pages": [508],
            "text": "Câu 4. Tim có mấy ngăn? A. 2 B. 3 C. 4 D. 5",
        },
    ]
    vecs = fake_embedder.embed_passages([c["text"] for c in chunks])
    store = VectorStore(tmp_path / "index")
    store.build(vecs, chunks, manifest_info={"document_id": "anatomy-textbook", "chunk_count": len(chunks)})
    store.save()
    return store


def test_hybrid_retriever_downweights_mcq_and_expands_neighbors(tmp_path, fake_embedder):
    store = _build_test_store(tmp_path, fake_embedder)
    retriever = Retriever(
        vector_store=store,
        embedder=fake_embedder,
        top_k=1,
        similarity_threshold=0.0,
        enable_hybrid=True,
        enable_query_expansion=True,
        enable_neighbor_expansion=True,
    )
    res = retriever.retrieve("Tim có mấy ngăn?")
    assert not res.insufficient_evidence
    assert res.retrieval_method == "hybrid_rrf"
    assert res.chunks[0].chunk["chapter"] != "Bộ câu hỏi trắc nghiệm trong sách"
    assert any(item.is_neighbor for item in res.chunks)
    assert "selected_chunks" in res.debug
    assert res.debug["original_query"] == "Tim có mấy ngăn?"


def test_api_accepts_history_and_returns_valid_response(tmp_path, fake_embedder):
    store = _build_test_store(tmp_path, fake_embedder)
    settings = Settings(
        GEMINI_API_KEY="",
        INDEX_DIR=str(tmp_path / "index"),
        SIMILARITY_THRESHOLD=0.0,
        RAG_DEBUG=True,
    )
    first_chunk_id = store.metadata[0]["chunk_id"]
    gen = GeminiGenerator(
        api_key="",
        raw_caller=lambda _s, _u: json.dumps(
            {
                "answer": "Đây là câu trả lời nối tiếp dựa trên ngữ cảnh.",
                "cited_chunk_ids": [first_chunk_id],
                "sufficient_evidence": True,
            },
            ensure_ascii=False,
        ),
    )
    app = create_app(
        settings=settings,
        vector_store=store,
        embedder=fake_embedder,
        generator=gen,
        load_on_startup=False,
    )
    with TestClient(app) as client:
        resp = client.post(
            "/api/rag/ask",
            json={
                "question": "Nó có chức năng gì?",
                "history": [{"role": "user", "content": "Tim nằm ở đâu?"}],
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "answered"
        assert body["metadata"]["retrieval_method"] == "hybrid_rrf"
        assert body["metadata"]["debug"]["used_history"] is True
