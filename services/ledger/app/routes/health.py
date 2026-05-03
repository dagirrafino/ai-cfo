"""Health check endpoint — public, no auth."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter

from app import __version__
from app.config import get_settings
from app.db import pool

router = APIRouter()


@router.get("/health", tags=["health"])
async def health() -> dict[str, object]:
    """Liveness check — returns 200 if the process is up.

    Does NOT verify the database connection (that runs in /readiness).
    """

    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.service_name,
        "version": __version__,
        "environment": settings.environment,
        "timestamp": datetime.now(UTC).isoformat(),
    }


@router.get("/readiness", tags=["health"])
async def readiness() -> dict[str, object]:
    """Readiness check — verifies the database connection is live."""

    async with pool().acquire() as conn:
        result = await conn.fetchval("select 1")
    return {"status": "ready", "db": result == 1}
