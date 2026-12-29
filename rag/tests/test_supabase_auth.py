"""Offline Supabase Auth contract tests for Cloud RAG."""

from __future__ import annotations

import httpx
import pytest
from fastapi.testclient import TestClient

from rag.app.config import Settings
from rag.app.main import create_app
from rag.app.supabase_auth import supabase_user_endpoint

_AUTH_HOST = "https://project-fixture.supabase.co"
_PUBLISHABLE_KEY = "sb_publishable_fixture"
_TOKEN = "test-session-token"


def test_supabase_validation_uses_https_and_publishable_key():
    assert supabase_user_endpoint(f"{_AUTH_HOST}/", _PUBLISHABLE_KEY) == f"{_AUTH_HOST}/auth/v1/user"
    assert supabase_user_endpoint("http://project-fixture.supabase.co", _PUBLISHABLE_KEY) is None
    assert supabase_user_endpoint(f"{_AUTH_HOST}/other", _PUBLISHABLE_KEY) is None
    assert supabase_user_endpoint("https://user@project-fixture.supabase.co", _PUBLISHABLE_KEY) is None
    assert supabase_user_endpoint(_AUTH_HOST, "sb_secret_fixture") is None


def test_auth_required_without_config_fails_closed(tmp_path):
    settings = Settings(INDEX_DIR=str(tmp_path), RAG_SUPABASE_AUTH_REQUIRED=True)
    with TestClient(create_app(settings=settings, load_on_startup=False)) as client:
        assert client.get("/api/rag/ready").status_code == 503
        assert client.post("/api/rag/ask", json={"question": "Kiểm thử"}).status_code == 503
        assert client.get("/api/rag/documents").status_code == 503


@pytest.mark.parametrize(
    ("upstream_status", "anonymous", "outcome"),
    [(200, False, 200), (200, True, 401), (401, False, 401), (503, False, 503)],
)
def test_routes_verify_token_with_supabase_before_access(tmp_path, upstream_status, anonymous, outcome):
    calls = []

    def get_user(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        assert str(request.url) == f"{_AUTH_HOST}/auth/v1/user"
        assert request.method == "GET"
        assert request.headers["Authorization"] == f"Bearer {_TOKEN}"
        assert request.headers["apikey"] == _PUBLISHABLE_KEY
        return httpx.Response(upstream_status, json={
            "id": "b71e2151-154d-40f6-8dae-b110ae47c6f9",
            "role": "authenticated",
            "is_anonymous": anonymous,
        })

    settings = Settings(
        INDEX_DIR=str(tmp_path),
        RAG_SUPABASE_AUTH_REQUIRED=True,
        RAG_SUPABASE_URL=_AUTH_HOST,
        RAG_SUPABASE_PUBLISHABLE_KEY=_PUBLISHABLE_KEY,
    )
    app = create_app(
        settings=settings, auth_transport=httpx.MockTransport(get_user), load_on_startup=False
    )
    with TestClient(app) as client:
        assert client.post("/api/rag/ask", json={"question": "Kiểm thử"}).status_code == 401
        assert calls == []
        response = client.get("/api/rag/documents", headers={"Authorization": f"Bearer {_TOKEN}"})
        assert response.status_code == outcome
        assert _TOKEN not in response.text and _PUBLISHABLE_KEY not in response.text

    assert len(calls) == 1
