"""Internal API key auth — same shape as the ledger service."""

from __future__ import annotations

from fastapi import Header, HTTPException, status

from app.config import get_settings


async def require_internal_key(x_internal_key: str | None = Header(default=None)) -> None:
    settings = get_settings()
    expected = settings.internal_api_key
    if not expected:
        if settings.environment == "production":
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="INTERNAL_API_KEY not configured",
            )
        return
    if not x_internal_key or x_internal_key != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid internal key"
        )
