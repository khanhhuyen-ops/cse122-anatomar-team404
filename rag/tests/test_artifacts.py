"""Offline readiness and integrity tests using a synthetic FAISS snapshot."""

from __future__ import annotations

import hashlib
import json
import logging
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace

import httpx
import huggingface_hub
import pytest
from botocore.response import StreamingBody
from botocore.stub import ANY, Stubber
from fastapi.testclient import TestClient
from pydantic import SecretStr

from rag.app.artifacts import create_r2_client, load_hf_artifacts, r2_artifact_prefix
from rag.app.config import Settings
from rag.app.generator import GeminiGenerator
from rag.app.main import create_app
from rag.app.vector_store import INDEX_FILENAME, MANIFEST_FILENAME, METADATA_FILENAME, VectorStore
from rag.scripts.deploy import prepare_index, publish_r2_index

_REVISION = "a" * 40
_TOKEN = "synthetic-read-only-token"
_JWT = {"Authorization": "Bearer synthetic-session"}


@pytest.fixture()
def r2_settings(approved_bundle) -> Settings:
    settings, _ = approved_bundle
    return settings.model_copy(update={
        "hf_artifact_repo": "",
        "hf_artifact_revision": "",
        "hf_artifact_manifest_sha256": "",
        "r2_account_id": "a" * 32,
        "r2_bucket": "anatomar-test-rag",
        "r2_manifest_sha256": settings.hf_artifact_manifest_sha256,
        "r2_access_key_id": SecretStr("test-access-key"),
        "r2_secret_access_key": SecretStr("test-secret-key"),
    })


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

    monkeypatch.setattr("rag.app.artifacts.load_hf_artifacts", fail)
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


@pytest.mark.parametrize("corrupt_index", [False, True])
def test_r2_index_is_verified_before_faiss(
    monkeypatch, r2_settings, approved_bundle, fake_embedder, auth_transport, corrupt_index
):
    _, path = approved_bundle
    prefix = r2_artifact_prefix(r2_settings.r2_manifest_sha256)
    s3 = create_r2_client(r2_settings)
    monkeypatch.setattr("rag.app.artifacts.create_r2_client", lambda _: s3)
    names = [MANIFEST_FILENAME, INDEX_FILENAME]
    if not corrupt_index:
        names.append(METADATA_FILENAME)

    with Stubber(s3) as stub:
        for name in names:
            body = (
                b"corrupted index"
                if corrupt_index and name == INDEX_FILENAME
                else (path / name).read_bytes()
            )
            stub.add_response(
                "get_object", {"Body": StreamingBody(BytesIO(body), len(body))},
                {"Bucket": r2_settings.r2_bucket, "Key": prefix + name},
            )
        if corrupt_index:
            monkeypatch.setattr(
                "rag.app.vector_store.faiss.read_index",
                lambda _: pytest.fail("FAISS received a corrupt index"),
            )
        app = create_app(
            settings=r2_settings, embedder=fake_embedder, auth_transport=auth_transport,
            generator=GeminiGenerator(api_key="", raw_caller=lambda _system, _prompt: "{}"),
        )
        with TestClient(app) as client:
            assert client.get("/ready").status_code == (503 if corrupt_index else 200)
            assert client.get("/api/rag/documents").status_code == 401
            documents = client.get("/api/rag/documents", headers=_JWT).json()["documents"]
            assert bool(documents) == (not corrupt_index)
        stub.assert_no_pending_responses()


def test_r2_publisher_resumes_existing_files_and_commits_manifest_last(
    tmp_path, approved_bundle, r2_settings, monkeypatch
):
    _, source = approved_bundle
    staged = tmp_path / "staged"
    staged.mkdir()
    digest = prepare_index(source, staged, r2_settings.embedding_model)
    assert digest == prepare_index(source, staged, r2_settings.embedding_model)
    prefix = r2_artifact_prefix(digest)
    s3 = create_r2_client(r2_settings)
    monkeypatch.setattr("rag.scripts.deploy.create_r2_client", lambda _: s3)

    with Stubber(s3) as stub:
        for name in (INDEX_FILENAME, METADATA_FILENAME, MANIFEST_FILENAME):
            location = {"Bucket": r2_settings.r2_bucket, "Key": prefix + name}
            params = {**location, "Body": ANY, "IfNoneMatch": "*"}
            if name == INDEX_FILENAME:
                stub.add_client_error(
                    "put_object", "PreconditionFailed", http_status_code=412, expected_params=params
                )
                body = (staged / name).read_bytes()
                stub.add_response("get_object", {"Body": StreamingBody(BytesIO(body), len(body))}, location)
            else:
                stub.add_response("put_object", {}, params)
        publish_r2_index(staged, digest, r2_settings)
        stub.assert_no_pending_responses()


def test_default_textbook_cannot_be_prepared_for_upload(tmp_path, approved_bundle, r2_settings):
    _, source = approved_bundle
    manifest_path = source / MANIFEST_FILENAME
    manifest = json.loads(manifest_path.read_bytes())
    manifest["document_id"] = "anatomy-textbook"
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    staged = tmp_path / "staged"
    staged.mkdir()
    with pytest.raises(ValueError, match="default textbook stays local"):
        prepare_index(source, staged, r2_settings.embedding_model)
    assert manifest_path.read_bytes() == json.dumps(manifest).encode("utf-8")


def test_conflicting_remote_sources_fail_closed(approved_bundle, r2_settings, fake_embedder):
    settings, _ = approved_bundle
    r2_settings.hf_artifact_repo = settings.hf_artifact_repo
    with TestClient(create_app(settings=r2_settings, embedder=fake_embedder)) as client:
        assert client.get("/ready").status_code == 503
