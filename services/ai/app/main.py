"""AI service FastAPI application."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI

from app import __version__
from app.config import get_settings
from app.ledger_client import close_client
from app.logging_config import configure_logging
from app.routes import chat, health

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
    try:
        yield
    finally:
        log.info("service.stop", service=settings.service_name)
        await close_client()


app = FastAPI(
    title="AI CFO — AI",
    description="LLM orchestration, chat chain, verification layer.",
    version=__version__,
    lifespan=lifespan,
    docs_url="/docs" if get_settings().environment != "production" else None,
    redoc_url=None,
)

app.include_router(health.router)
app.include_router(chat.router, prefix="/internal/ai")
