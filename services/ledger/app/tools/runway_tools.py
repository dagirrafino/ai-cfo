"""Runway and cash-balance tool functions for the AI service.

These are the typed wrappers registered in TOOL_REGISTRY. The AI service
calls them by name; the ledger service executes the computation.
"""

from __future__ import annotations

from typing import Any

from app.models.results import ToolResultBase
from app.services.runway import compute_cash_balance, compute_runway
from app.tools.tool_registry import TOOL_REGISTRY, ToolContext, ToolDefinition

# ----------------------------------------------------------------
# get_runway
# ----------------------------------------------------------------
_GET_RUNWAY_DEF: ToolDefinition = {
    "name": "get_runway",
    "description": (
        "Calculate the company's cash runway in months. "
        "Returns cash balance, monthly burn rate, and months of runway remaining."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "lookback_days": {
                "type": "integer",
                "description": "Number of days to average burn over. Default 30.",
                "default": 30,
            }
        },
        "required": [],
    },
}


async def _get_runway(ctx: ToolContext, inp: dict[str, Any]) -> ToolResultBase:
    return await compute_runway(ctx.workspace_id, lookback_days=inp.get("lookback_days", 30))


TOOL_REGISTRY["get_runway"] = (_GET_RUNWAY_DEF, _get_runway)

# ----------------------------------------------------------------
# get_cash_balance
# ----------------------------------------------------------------
_GET_CASH_BALANCE_DEF: ToolDefinition = {
    "name": "get_cash_balance",
    "description": (
        "Return the total cash balance across all active bank and cash accounts. "
        "Excludes credit card liabilities."
    ),
    "input_schema": {
        "type": "object",
        "properties": {},
        "required": [],
    },
}


async def _get_cash_balance(ctx: ToolContext, inp: dict[str, Any]) -> ToolResultBase:
    return await compute_cash_balance(ctx.workspace_id)


TOOL_REGISTRY["get_cash_balance"] = (_GET_CASH_BALANCE_DEF, _get_cash_balance)
