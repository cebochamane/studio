import pytest
from fastapi import HTTPException
from jose import jwt

from app.core.auth import get_authenticated_user_id
from app.config import settings


@pytest.mark.asyncio
async def test_valid_token_returns_user_id(monkeypatch):
    monkeypatch.setattr(settings, "secret_key", "test-secret-key-test-secret-key")
    token = jwt.encode({"userId": "user-123", "email": "u@example.com"}, settings.secret_key, algorithm="HS256")

    user_id = await get_authenticated_user_id(authorization=f"Bearer {token}", user_agent=None)

    assert user_id == "user-123"


@pytest.mark.asyncio
async def test_invalid_token_fails(monkeypatch):
    monkeypatch.setattr(settings, "secret_key", "test-secret-key-test-secret-key")

    with pytest.raises(HTTPException):
        await get_authenticated_user_id(authorization="Bearer invalid.token.value", user_agent=None)


@pytest.mark.asyncio
async def test_missing_token_fails():
    with pytest.raises(HTTPException):
        await get_authenticated_user_id(authorization=None, x_service_token=None, x_forwarded_user=None, user_agent=None)


@pytest.mark.asyncio
async def test_spoofed_user_id_is_rejected_without_valid_service_token(monkeypatch):
    monkeypatch.setattr(settings, "secret_key", "test-secret-key-test-secret-key")
    monkeypatch.setattr(settings, "ai_service_token", "service-token")

    with pytest.raises(HTTPException):
        await get_authenticated_user_id(
            authorization=None,
            x_service_token="wrong-token",
            x_forwarded_user="spoofed-user",
            user_agent=None,
        )