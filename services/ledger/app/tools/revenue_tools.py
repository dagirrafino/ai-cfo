"""Revenue / MRR tool functions for the AI service."""

from __future__ import annotations

from typing import Any

from app.models.results import ToolResultBase
from app.services.mrr import compute_mrr
from app.tools.tool_registry import TOOL_REGISTRY, ToolContext, ToolDefinition

_GET_MRR_DEF: ToolDefinition = {
    "name": "get_mrr",
    "description": (
        "Return Monthly Recurring Revenue (MRR) and ARR. "
        "For Stripe-connected workspaces this reflects actual subscription revenue. "
        "For CSV-only workspaces it reflects all inflows in the past 30 days."
    ),
    "input_schema": {
        "type": "object",
        "properties": {},
        "required": [],
    },
}


async def _get_mrr(ctx: ToolContext, inp: dict[str, Any]) -> ToolResultBase:
    return await compute_mrr(ctx.workspace_id)


TOOL_REGISTRY["get_mrr"] = (_GET_MRR_DEF, _get_mrr)
