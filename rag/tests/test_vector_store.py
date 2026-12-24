"""Unit tests for rag.app.vector_store (FAISS IndexFlatIP save/load/hash-check)."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pytest

from rag.app.vector_store import VectorStore


def _sample_chunks():
    return [
        {
            "chunk_id": "chunk_0001",
            "document_id": "anatomy-textbook",
            "document_title": "Giải phẫu người",
            "chapter": "Bài 20 · Tim và hệ bạch huyết",
            "pdf_page": 218,
            "pdf_pages": [218],
            "printed_page": 214,
            "printed_pages": [214],
            "text": "Tim nằm trong lồng ngực giữa hai phổi và có bốn buồng.",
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
            "text": "Phổi là cơ quan chính của hệ hô hấp thực hiện trao đổi khí.",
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
            "text": "Hai thận nằm sau phúc mạc có nhiệm vụ bài tiết nước tiểu.",
        },
    ]


def test_vector_store_build_save_load_and_search(tmp_path: Path, fake_embedder) -> None:
    chunks = _sample_chunks()
    vectors = fake_embedder.embed_passages([c["text"] for c in chunks])
    manifest_info = {
        "pdf_sha256": "abc123",
        "config_fingerprint": "cfg456",
        "embedding_model": fake_embedder.model_name,
    }

    store = VectorStore(tmp_path / "idx")
    store.build(vectors, chunks, manifest_info=manifest_info)
    store.save()

    # Ensure no pickle files exist
    saved_files = {p.name for p in (tmp_path / "idx").iterdir()}
    assert saved_files == {"faiss.index", "metadata.json", "manifest.json"}
    assert not any(name.endswith((".pkl", ".pickle")) for name in saved_files)

    # Hash & config fingerprint check
    reloaded = VectorStore(tmp_path / "idx")
    assert reloaded.is_up_to_date("abc123", "cfg456") is True
    assert reloaded.is_up_to_date("different_hash", "cfg456") is False
    assert reloaded.is_up_to_date("abc123", "different_cfg") is False

    reloaded.load()
    assert reloaded.is_loaded is True
    assert reloaded.size == 3

    q_vec = fake_embedder.embed_query("Tim nằm trong lồng ngực giữa hai phổi")
    results = reloaded.search(q_vec, top_k=2)
    assert len(results) == 2
    assert results[0][0]["chunk_id"] == "chunk_0001"
    assert results[0][1] >= results[1][1]


def test_vector_store_missing_index_raises(tmp_path: Path) -> None:
    store = VectorStore(tmp_path / "nonexistent")
    assert store.exists_on_disk() is False
    with pytest.raises(FileNotFoundError):
        store.load()


def test_vector_store_metadata_mismatch_raises(tmp_path: Path, fake_embedder) -> None:
    chunks = _sample_chunks()
    vectors = fake_embedder.embed_passages([c["text"] for c in chunks])
    store = VectorStore(tmp_path / "idx")
    store.build(vectors, chunks, manifest_info={"pdf_sha256": "h", "config_fingerprint": "c"})
    store.save()

    # Corrupt metadata to have only 1 entry instead of 3
    store.metadata_path.write_text(json.dumps([chunks[0]]), encoding="utf-8")

    reloaded = VectorStore(tmp_path / "idx")
    with pytest.raises(ValueError, match="does not match"):
        reloaded.load()
