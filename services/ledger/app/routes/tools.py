"""Tool execution endpoint — used by the AI service.

GET  /internal/ledger/tools           — list registered tool definitions
POST /internal/ledger/tools/{name}    — execute a named tool
"""

from __future__ import annotations

from typing import Any

import structlog
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth import require_internal_key
from app.tools.tool_registry import ToolContext, execute_tool, get_tool_definitions

log = structlog.get_logger(__name__)

router = APIRouter(
    prefix="/internal/ledger",
    dependencies=[Depends(require_internal_key)],
)


class ToolExecuteRequest(BaseModel):
    workspace_id: str
    model_config = {"extra": "allow"}  # extra fields become tool input


@router.get("/tools")
async def list_tools() -> dict[str, Any]:
    """Return all registered tool definitions (Anthropic-compatible format)."""
    return {"tools": get_tool_definitions()}


@router.post("/tools/{tool_name}")
async def run_tool(
    tool_name: str,
    body: ToolExecuteRequest,
) -> dict[str, Any]:
    """Execute a ledger tool and return the result as JSON."""

    ctx = ToolContext(workspace_id=body.workspace_id)
    # Everything except workspace_id flows through as tool input
    input_data: dict[str, Any] = body.model_extra or {}

    log.info("tool.execute", tool=tool_name, workspace_id=body.workspace_id)

    try:
        result = await execute_tool(tool_name, ctx, input_data)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown tool: {tool_name!r}. Available: {[t['name'] for t in get_tool_definitions()]}",
        ) from exc
    except Exception as exc:
        log.error("tool.execute.error", tool=tool_name, error=str(exc))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Tool execution failed: {exc}",
        ) from exc

    return {"tool_name": tool_name, "result": result.model_dump(mode="json")}
