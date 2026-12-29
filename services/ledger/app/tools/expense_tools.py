"""Expense / burn-rate tool functions for the AI service."""

from __future__ import annotations

from typing import Any

from app.models.results import ToolResultBase
from app.services.burn import compute_burn_rate
from app.tools.tool_registry import TOOL_REGISTRY, ToolContext, ToolDefinition

_GET_BURN_DEF: ToolDefinition = {
    "name": "get_burn_rate",
    "description": (
        "Return the company's gross and net burn rate over a given period. "
        "Net burn is positive when spending exceeds revenue (burning cash) "
        "and negative when revenue exceeds spending (cash-flow positive)."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "period_days": {
                "type": "integer",
                "description": "Look-back window in days. Default 30.",
                "default": 30,
            }
        },
        "required": [],
    },
}


async def _get_burn(ctx: ToolContext, inp: dict[str, Any]) -> ToolResultBase:
    return await compute_burn_rate(ctx.workspace_id, period_days=inp.get("period_days", 30))


TOOL_REGISTRY["get_burn_rate"] = (_GET_BURN_DEF, _get_burn)
