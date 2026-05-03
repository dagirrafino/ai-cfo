"""Asyncpg connection pool for the ledger service."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import asyncpg
import structlog

from app.config import get_settings

log = structlog.get_logger(__name__)

_pool: asyncpg.Pool | None = None


async def init_pool() -> asyncpg.Pool:
    """Initialise the global connection pool. Call once at startup."""

    global _pool
    if _pool is not None:
        return _pool

    settings = get_settings()
    log.info("db.pool.init", min=settings.db_pool_min_size, max=settings.db_pool_max_size)
    _pool = await asyncpg.create_pool(
        dsn=settings.database_url,
        min_size=settings.db_pool_min_size,
        max_size=settings.db_pool_max_size,
        command_timeout=30,
    )
    return _pool


async def close_pool() -> None:
    """Close the pool. Call on shutdown."""

    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None
        log.info("db.pool.closed")


def pool() -> asyncpg.Pool:
    """Get the active pool. Raises if not yet initialised."""

    if _pool is None:
        raise RuntimeError("Database pool not initialised. Call init_pool() at startup.")
    return _pool


@asynccontextmanager
async def acquire() -> AsyncIterator[asyncpg.Connection]:
    """Acquire a connection from the pool."""

    async with pool().acquire() as conn:
        yield conn
