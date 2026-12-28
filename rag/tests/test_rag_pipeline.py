"""Unit & integration tests for retriever, generator, and RAGService."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from rag.app.generator import GeminiGenerator, GeneratorError
from rag.app.prompts import INSUFFICIENT_EVIDENCE_MESSAGE
from rag.app.rag_service import RAGService
from rag.app.retriever import Retriever
from rag.app.vector_store import VectorStore


def _build_store(tmp_path: Path, fake_embedder) -> VectorStore:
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
            "text": "Tim nằm trong lồng ngực giữa hai phổi trên cơ hoành có bốn buồng hai tâm nhĩ và hai tâm thất.",
        },
        {
            "chunk_id": "chunk_0002",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 18 · Phế quản chính, cuống phổi và phổi",
            "pdf_page": 194,
            "pdf_pages": [194],
            "printed_page": 190,
            "printed_pages": [190],
            "text": "Phổi là cơ quan chính của hệ hô hấp thực hiện trao đổi khí phổi phải có ba thùy phổi trái có hai thùy.",
        },
        {
            "chunk_id": "chunk_0003",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 27 · Thận và niệu quản",
            "pdf_page": 286,
            "pdf_pages": [286],
            "printed_page": 282,
            "printed_pages": [282],
            "text": "Hai thận nằm sau phúc mạc ở hai bên cột sống thắt lưng có nhiệm vụ bài tiết nước tiểu và điện giải.",
        },
    ]
    vectors = fake_embedder.embed_passages([c["text"] for c in chunks])
    store = VectorStore(tmp_path / "idx")
    store.build(vectors, chunks, manifest_info={"pdf_sha256": "h", "config_fingerprint": "c"})
    return store


def test_retriever_validates_empty_and_too_long_questions(tmp_path: Path, fake_embedder) -> None:
    store = _build_store(tmp_path, fake_embedder)
    retriever = Retriever(store, fake_embedder, top_k=3, similarity_threshold=0.1, max_question_length=50)

    with pytest.raises(ValueError, match="không được để trống"):
        retriever.retrieve("   \n\t  ")

    with pytest.raises(ValueError, match="vượt quá giới hạn"):
        retriever.retrieve("a" * 51)


def test_retriever_semantic_ranking_and_threshold_refusal(tmp_path: Path, fake_embedder) -> None:
    store = _build_store(tmp_path, fake_embedder)
    retriever = Retriever(store, fake_embedder, top_k=3, similarity_threshold=0.25)

    res = retriever.retrieve("Tim nằm trong lồng ngực giữa hai phổi có mấy buồng?")
    assert res.insufficient_evidence is False
    assert len(res.chunks) >= 1
    assert res.chunks[0].chunk["chunk_id"] == "chunk_0001"

    # Completely out-of-scope query fails similarity threshold
    oos = retriever.retrieve("Quicksort Python JavaScript cryptocurrency bitcoin weather")
    assert oos.insufficient_evidence is True
    assert oos.chunks == []


def test_generator_rejects_hallucinated_citations_and_keeps_valid_ones() -> None:
    def fake_caller(_sys: str, _usr: str) -> str:
        return json.dumps(
            {
                "answer": "Tim nằm trong lồng ngực giữa hai phổi [1].",
                "cited_chunk_ids": ["chunk_9999", "chunk_0001", "chunk_0001", "fake_page_500"],
                "sufficient_evidence": True,
            },
            ensure_ascii=False,
        )

    gen = GeminiGenerator(api_key="", model="test-model", raw_caller=fake_caller)
    result = gen.generate(
        question="Tim nằm ở đâu?",
        context_block="[chunk_0001] Tim nằm trong lồng ngực...",
        allowed_chunk_ids=["chunk_0001"],
    )
    assert result.sufficient_evidence is True
    assert result.cited_chunk_ids == ["chunk_0001"]


def test_generator_falls_back_when_all_citations_invalid() -> None:
    def fake_caller(_sys: str, _usr: str) -> str:
        return json.dumps(
            {
                "answer": "Con người có 3 quả tim theo trang 999.",
                "cited_chunk_ids": ["chunk_9999"],
                "sufficient_evidence": True,
            },
            ensure_ascii=False,
        )

    gen = GeminiGenerator(api_key="", model="test-model", raw_caller=fake_caller)
    result = gen.generate(
        question="Con người có mấy quả tim?",
        context_block="[chunk_0001] Tim nằm trong lồng ngực...",
        allowed_chunk_ids=["chunk_0001"],
    )
    assert result.sufficient_evidence is False
    assert result.cited_chunk_ids == []
    assert result.answer == INSUFFICIENT_EVIDENCE_MESSAGE


def test_generator_handles_invalid_json_and_missing_api_key() -> None:
    gen_bad = GeminiGenerator(api_key="", raw_caller=lambda _s, _u: "not valid json")
    with pytest.raises(GeneratorError, match="không hợp lệ"):
        gen_bad.generate("Tim?", "[chunk_0001] Tim", ["chunk_0001"])

    gen_no_key = GeminiGenerator(api_key="")
    assert gen_no_key.is_configured is False
    with pytest.raises(GeneratorError, match="GEMINI_API_KEY"):
        gen_no_key.generate("Tim?", "[chunk_0001] Tim", ["chunk_0001"])


def test_rag_service_maps_real_chunk_metadata_only(tmp_path: Path, fake_embedder) -> None:
    store = _build_store(tmp_path, fake_embedder)
    retriever = Retriever(store, fake_embedder, top_k=3, similarity_threshold=0.2)

    def fake_caller(_sys: str, _usr: str) -> str:
        return json.dumps(
            {
                "answer": "Tim nằm trong lồng ngực, giữa hai phổi và có bốn buồng [1].",
                "cited_chunk_ids": ["chunk_0001", "chunk_fake"],
                "sufficient_evidence": True,
            },
            ensure_ascii=False,
        )

    gen = GeminiGenerator(api_key="", model="mock-gemini", raw_caller=fake_caller)
    service = RAGService(retriever=retriever, generator=gen)

    resp = service.ask("Tim nằm trong lồng ngực giữa hai phổi")
    assert resp.sufficient_evidence is True
    assert len(resp.sources) == 1
    src = resp.sources[0]
    assert src.chunk_id == "chunk_0001"
    assert src.pdf_page == 218
    assert src.printed_page == 214
    assert src.chapter == "Bài 20 · Tim và hệ bạch huyết"


def test_rag_service_out_of_scope_skips_llm(tmp_path: Path, fake_embedder) -> None:
    store = _build_store(tmp_path, fake_embedder)
    retriever = Retriever(store, fake_embedder, top_k=3, similarity_threshold=0.4)

    def should_not_be_called(_sys: str, _usr: str) -> str:
        raise AssertionError("LLM should not be called when retrieval has insufficient evidence")

    gen = GeminiGenerator(api_key="", model="mock-gemini", raw_caller=should_not_be_called)
    service = RAGService(retriever=retriever, generator=gen)

    resp = service.ask("Thời tiết Hà Nội ngày mai thế nào?")
    assert resp.sufficient_evidence is False
    assert resp.sources == []
    assert resp.answer == INSUFFICIENT_EVIDENCE_MESSAGE
