"""Internal API key auth — gates calls from the Next.js app and AI service."""

from __future__ import annotations

from fastapi import Header, HTTPException, status

from app.config import get_settings


async def require_internal_key(x_internal_key: str | None = Header(default=None)) -> None:
    """Dependency that rejects requests without the shared internal secret.

    In dev (no key configured) it allows everything. In prod the key is mandatory.
    """

    settings = get_settings()
    expected = settings.internal_api_key
    if not expected:
        # Permissive in dev — log noisily so it's not silently insecure in prod.
        if settings.environment == "production":
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="INTERNAL_API_KEY not configured",
            )
        return
    if not x_internal_key or x_internal_key != expected:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid internal key")
