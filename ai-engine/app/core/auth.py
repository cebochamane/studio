"""Authentication helpers for FastAPI routes.

Security note:
Identity must always come from a verified JWT claim, never from client
payload/query/body fields. Service-to-service forwarding uses signed
delegation tokens rather than raw header trust.
"""

import time
from typing import Any, Dict, Optional

from fastapi import Header, HTTPException, status
from jose import JWTError, jwt

from app.config import settings


def _extract_user_id_from_claims(claims: Dict[str, Any]) -> str:
    # Support common claim conventions used across services.
    user_id = claims.get("userId") or claims.get("user_id") or claims.get("sub")
    if not user_id or not isinstance(user_id, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: missing user identity",
        )
    return user_id


def _validate_service_token(x_service_token: Optional[str]) -> bool:
    """Validate the shared service token for internal service-to-service calls."""
    expected = getattr(settings, "ai_service_token", None) or None
    if not expected:
        return False
    # Constant-time comparison to prevent timing attacks
    import hmac
    return hmac.compare_digest(x_service_token.encode(), expected.encode())


def _validate_delegated_user_token(token: str) -> str:
    """Validate a signed delegation token from a trusted backend service.

    The backend issues a short-lived JWT with:
      - sub: the user id being delegated
      - purpose: "delegation"
      - iss: "uhambo-backend"
    This prevents raw header injection of user identity.
    """
    try:
        claims = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired delegation token",
        )

    if claims.get("purpose") != "delegation":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token is not a valid delegation token",
        )

    if claims.get("iss") != "uhambo-backend":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Delegation token from untrusted issuer",
        )

    # Check expiry (jose handles this, but double-check)
    exp = claims.get("exp")
    if exp and exp < time.time():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Delegation token has expired",
        )

    return _extract_user_id_from_claims(claims)


async def get_authenticated_user_id(
    authorization: Optional[str] = Header(default=None),
    x_service_token: Optional[str] = Header(default=None),
    x_delegated_user_token: Optional[str] = Header(default=None),
    user_agent: Optional[str] = Header(default=None),
) -> str:
    """FastAPI dependency that returns authenticated user id.

    Rules:
      - If a valid service token is provided (internal call), identity MUST
        come from a signed delegation token (x-delegated-user-token) rather
        than a raw header value. If no delegation token is provided, the
        call is treated as a system-level operation (identity = "__service__").
      - Otherwise, require a user JWT in `Authorization`.
      - Reject requests appearing to come from browsers when no service token.
    """
    # Internal service call
    if x_service_token and _validate_service_token(x_service_token):
        if x_delegated_user_token:
            return _validate_delegated_user_token(x_delegated_user_token)
        # Service token provided but no delegation; allow service-level calls
        # to operate without per-user context
        return "__service__"

    # Reject browser-origin traffic if no service token present
    if user_agent and any(b in (user_agent or "").lower() for b in ["mozilla", "chrome", "safari", "edge"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Direct browser access to AI Engine is not allowed",
        )

    # Fallback: expect a user JWT
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization header",
        )

    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header",
        )

    token = parts[1].strip()
    try:
        claims = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    return _extract_user_id_from_claims(claims)
