"""Ledger service FastAPI application."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI

from app import __version__
from app.config import get_settings
from app.db import close_pool, init_pool
from app.logging_config import configure_logging
from app.routes import health, ingest, metrics, tools

# Register Phase 1 tool implementations (side-effect: populates TOOL_REGISTRY)
import app.tools.expense_tools  # noqa: F401
import app.tools.revenue_tools  # noqa: F401
import app.tools.runway_tools   # noqa: F401
import app.tools.search_tools   # noqa: F401

log = structlog.get_logger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    settings = get_settings()
    log.info(
        "service.start",
        service=settings.service_name,
        version=__version__,
        environment=settings.environment,
    )
    await init_pool()
    try:
        yield
    finally:
        log.info("service.stop", service=settings.service_name)
        await close_pool()


app = FastAPI(
    title="AI CFO — Ledger",
    description="Deterministic financial computations and LLM tool functions.",
    version=__version__,
    lifespan=lifespan,
    # Internal service: no public API docs in prod
    docs_url="/docs" if get_settings().environment != "production" else None,
    redoc_url=None,
)

app.include_router(health.router)
app.include_router(metrics.router)
app.include_router(ingest.router)
app.include_router(tools.router)
