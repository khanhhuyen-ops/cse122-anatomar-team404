"""Verify RAG callers with the project's Supabase Auth endpoint."""

from __future__ import annotations

from urllib.parse import urlsplit
from uuid import UUID

import httpx
from fastapi import HTTPException, status


def supabase_user_endpoint(base_url: str, publishable_key: str) -> str | None:
    if not publishable_key.startswith("sb_publishable_") or not base_url:
        return None
    if any(character.isspace() for character in base_url + publishable_key):
        return None
    try:
        parsed = urlsplit(base_url)
        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.path not in ("", "/")
            or parsed.username is not None
            or parsed.password is not None
            or parsed.query
            or parsed.fragment
        ):
            return None
        return str(httpx.URL(base_url.rstrip("/") + "/auth/v1/user"))
    except (ValueError, httpx.InvalidURL):
        return None


def _invalid_session() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Bạn cần đăng nhập để sử dụng trợ lý giải phẫu.",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def verify_user(
    client: httpx.AsyncClient,
    endpoint: str,
    publishable_key: str,
    authorization: str | None,
) -> str:
    parts = (authorization or "").split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise _invalid_session()

    try:
        response = await client.get(
            endpoint,
            headers={"apikey": publishable_key, "Authorization": f"Bearer {parts[1]}"},
        )
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Chưa thể xác minh phiên đăng nhập.") from None

    if response.status_code in (400, 401, 403):
        raise _invalid_session()
    if response.status_code != 200:
        raise HTTPException(status_code=503, detail="Chưa thể xác minh phiên đăng nhập.")

    try:
        user = response.json()
        if user.get("role") != "authenticated" or user.get("is_anonymous"):
            raise _invalid_session()
        return str(UUID(user["id"]))
    except (ValueError, TypeError, KeyError, AttributeError):
        raise _invalid_session() from None
