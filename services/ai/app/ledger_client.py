"""HTTP client for the ledger service.

The AI service never queries Postgres directly. All data flows through tool
functions exposed by the ledger service so that we have one place that
guarantees deterministic computation.
"""

from __future__ import annotations

from typing import Any

import httpx
import structlog

from app.config import get_settings

log = structlog.get_logger(__name__)

_client: httpx.AsyncClient | None = None


def get_client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        settings = get_settings()
        headers: dict[str, str] = {"User-Agent": "ai-cfo-ai/0.0"}
        if settings.internal_api_key:
            headers["X-Internal-Key"] = settings.internal_api_key
        _client = httpx.AsyncClient(
            base_url=settings.ledger_service_url,
            headers=headers,
            timeout=httpx.Timeout(30.0, connect=5.0),
        )
    return _client


async def close_client() -> None:
    global _client
    if _client is not None:
        await _client.aclose()
        _client = None


async def call_tool(tool_name: str, workspace_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Invoke a ledger tool by name. Returns the parsed JSON result.

    The AI orchestration layer will normally route via ``execute_tool`` in the
    ledger registry; this helper is for higher-level chains that need ad-hoc
    access (e.g. the digest generator).
    """

    response = await get_client().post(
        f"/internal/ledger/tools/{tool_name}",
        json={"workspace_id": workspace_id, **payload},
    )
    response.raise_for_status()
    result: dict[str, Any] = response.json()
    return result
