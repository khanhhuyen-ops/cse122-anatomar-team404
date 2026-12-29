"""Offline readiness and integrity tests using a synthetic FAISS snapshot."""

from __future__ import annotations

import hashlib
import json
import logging
from pathlib import Path
from types import SimpleNamespace

import httpx
import huggingface_hub
import pytest
from fastapi.testclient import TestClient

from rag.app.artifacts import load_hf_artifacts
from rag.app.config import Settings
from rag.app.generator import GeminiGenerator
from rag.app.main import create_app
from rag.app.vector_store import INDEX_FILENAME, MANIFEST_FILENAME, METADATA_FILENAME, VectorStore

_REVISION = "a" * 40
_TOKEN = "synthetic-read-only-token"
_JWT = {"Authorization": "Bearer synthetic-session"}


@pytest.fixture()
def approved_bundle(tmp_path: Path, fake_embedder) -> tuple[Settings, Path]:
    fake_embedder.dimension = fake_embedder.dim
    store_path = tmp_path / "fixture-index"
    store = VectorStore(store_path)
    chunks = [{
        "chunk_id": "synthetic-1",
        "document_id": "test-document",
        "document_title": "Tài liệu kiểm thử tổng hợp",
        "pdf_page": 9,
        "printed_page": 4,
        "text": "Chỉ mục tổng hợp để kiểm tra pipeline tải artifact.",
    }]
    store.build(
        fake_embedder.embed_passages([chunks[0]["text"]]),
        chunks,
        manifest_info={
            "embedding_model": fake_embedder.model_name,
            "document_id": "test-document",
            "document_title": "Tài liệu kiểm thử tổng hợp",
        },
    )
    store.save()

    manifest_path = store_path / MANIFEST_FILENAME
    manifest = json.loads(manifest_path.read_text())
    manifest["artifact_sha256"] = {
        name: hashlib.sha256((store_path / name).read_bytes()).hexdigest()
        for name in (INDEX_FILENAME, METADATA_FILENAME)
    }
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    settings = Settings(
        GEMINI_API_KEY="",
        EMBEDDING_MODEL=fake_embedder.model_name,
        INDEX_DIR=str(store_path),
        RAG_HF_ARTIFACT_REPO="fixtures/test-corpus",
        RAG_HF_ARTIFACT_REVISION=_REVISION,
        RAG_HF_ARTIFACT_MANIFEST_SHA256=hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
        RAG_HF_ARTIFACT_TOKEN=_TOKEN,
        RAG_SUPABASE_URL="https://auth-fixture.supabase.co",
        RAG_SUPABASE_PUBLISHABLE_KEY="sb_publishable_fixture",
    )
    return settings, store_path


def _mock_hub(monkeypatch, path: Path, *, private: bool = True, sha: str = _REVISION) -> list[str]:
    files: list[str] = []
    expected = {
        "repo_id": "fixtures/test-corpus",
        "repo_type": "dataset",
        "revision": _REVISION,
        "token": _TOKEN,
    }

    class FakeHub:
        def __init__(self, *, endpoint: str) -> None:
            assert endpoint == "https://huggingface.co"

        def repo_info(self, *, timeout: int, **kwargs):
            assert timeout > 0 and kwargs == expected
            return SimpleNamespace(sha=sha, private=private)

    def download(*, endpoint: str, filename: str, **kwargs) -> str:
        assert endpoint == "https://huggingface.co" and kwargs == expected
        files.append(filename)
        return str(path / Path(filename).name)

    monkeypatch.setattr(huggingface_hub, "HfApi", FakeHub)
    monkeypatch.setattr(huggingface_hub, "hf_hub_download", download)
    return files


@pytest.fixture()
def auth_transport() -> httpx.MockTransport:
    def get_user(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET"
        assert request.url == "https://auth-fixture.supabase.co/auth/v1/user"
        assert request.headers["apikey"] == "sb_publishable_fixture"
        assert request.headers["Authorization"] == _JWT["Authorization"]
        return httpx.Response(200, json={
            "id": "b71e2151-154d-40f6-8dae-b110ae47c6f9",
            "role": "authenticated",
            "is_anonymous": False,
        })

    return httpx.MockTransport(get_user)


def test_private_snapshot_loads_once_and_ready_reports_loaded(
    monkeypatch, approved_bundle, fake_embedder, auth_transport
):
    settings, path = approved_bundle
    downloads = _mock_hub(monkeypatch, path)
    generator = GeminiGenerator(api_key="", raw_caller=lambda _s, _q: "{}")
    app = create_app(
        settings=settings,
        embedder=fake_embedder,
        generator=generator,
        auth_transport=auth_transport,
    )

    with TestClient(app) as client:
        for route in ("/ready", "/api/rag/ready"):
            response = client.get(route)
            assert response.status_code == 200
            assert response.json()["chunk_count"] == 1
        assert client.get("/api/rag/documents").status_code == 401
        documents = client.get("/api/rag/documents", headers=_JWT).json()["documents"]
        assert documents[0]["document_id"] == "test-document"

    assert downloads == [f"index/{name}" for name in (MANIFEST_FILENAME, INDEX_FILENAME, METADATA_FILENAME)]


def test_bad_checksum_never_reaches_faiss_or_falls_back(
    monkeypatch, approved_bundle, fake_embedder, auth_transport
):
    settings, path = approved_bundle
    _mock_hub(monkeypatch, path)
    (path / INDEX_FILENAME).write_bytes(b"corrupt binary")
    faiss_reads = []
    monkeypatch.setattr("rag.app.vector_store.faiss.read_index", faiss_reads.append)

    app = create_app(settings=settings, embedder=fake_embedder, auth_transport=auth_transport)
    with TestClient(app) as client:
        assert client.get("/api/rag/health").status_code == 200
        assert client.get("/ready").status_code == 503
        assert client.get("/api/rag/documents", headers=_JWT).json()["documents"] == []
        assert client.post(
            "/api/rag/ask", headers=_JWT, json={"question": "Câu tổng hợp"}
        ).status_code == 503
    assert faiss_reads == []


def test_tampered_manifest_stops_before_fetching_binary(monkeypatch, approved_bundle):
    settings, path = approved_bundle
    downloads = _mock_hub(monkeypatch, path)
    (path / MANIFEST_FILENAME).write_text("{}")
    with pytest.raises(ValueError, match="checksum mismatch"):
        load_hf_artifacts(settings)
    assert downloads == [f"index/{MANIFEST_FILENAME}"]


@pytest.mark.parametrize("private,sha", [(False, _REVISION), (True, "b" * 40)])
def test_public_repository_or_changed_revision_is_rejected(monkeypatch, approved_bundle, private, sha):
    settings, path = approved_bundle
    downloads = _mock_hub(monkeypatch, path, private=private, sha=sha)
    with pytest.raises(ValueError, match="private and match"):
        load_hf_artifacts(settings)
    assert downloads == []


def test_floating_revision_rejected_without_hub_request(monkeypatch, approved_bundle):
    settings, path = approved_bundle
    _mock_hub(monkeypatch, path)
    settings.hf_artifact_revision = "main"
    with pytest.raises(ValueError, match="Incomplete"):
        load_hf_artifacts(settings)


def test_hub_error_does_not_expose_credentials(monkeypatch, approved_bundle, caplog):
    settings, _ = approved_bundle

    def fail(_):
        raise RuntimeError(f"Provider failure: {_TOKEN}")

    monkeypatch.setattr("rag.app.main.load_hf_artifacts", fail)
    with caplog.at_level(logging.ERROR), TestClient(create_app(settings=settings)) as client:
        response = client.get("/ready")
        assert response.status_code == 503
        assert _TOKEN not in response.text

    assert _TOKEN not in caplog.text
    assert "Failed to load RAG index on startup: RuntimeError" in caplog.text


def test_index_can_be_healthy_with_answer_generation_unconfigured(approved_bundle, fake_embedder):
    settings, path = approved_bundle
    settings.hf_artifact_repo = settings.hf_artifact_revision = settings.hf_artifact_manifest_sha256 = ""
    store = VectorStore(path)
    store.load()
    with TestClient(create_app(settings=settings, vector_store=store, embedder=fake_embedder)) as client:
        health = client.get("/api/rag/health")
        ready = client.get("/ready")
        assert health.json()["status"] == "ok"
        assert ready.status_code == 503
        assert ready.json()["llm_configured"] is False
