"""Tool registry — the LLM's vocabulary.

A tool is:
- A typed Python coroutine that takes a ``ToolContext`` plus structured input
- Returns a ``ToolResultBase`` subclass with ``source_transaction_ids``
- Has a JSON-Schema-compatible input definition for the Anthropic API

Phase 0 keeps the registry empty so we have a clean home for Phase 1+ wiring.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any, TypedDict

from app.models.results import ToolResultBase


class ToolDefinition(TypedDict):
    name: str
    description: str
    input_schema: dict[str, Any]


@dataclass(frozen=True)
class ToolContext:
    """Per-call context. Passed to every tool implementation."""

    workspace_id: str
    user_id: str | None = None


ToolHandler = Callable[[ToolContext, dict[str, Any]], Awaitable[ToolResultBase]]


# Map tool name -> (definition, handler). Populated in Phase 1+.
TOOL_REGISTRY: dict[str, tuple[ToolDefinition, ToolHandler]] = {}


def get_tool_definitions() -> list[ToolDefinition]:
    """Return all tool definitions for the Anthropic API."""

    return [definition for definition, _ in TOOL_REGISTRY.values()]


async def execute_tool(
    name: str, context: ToolContext, input_data: dict[str, Any]
) -> ToolResultBase:
    """Execute a registered tool and return its result.

    Raises ``KeyError`` if the tool name is unknown — the LLM should never
    invoke an unregistered tool, so this is a hard error rather than a
    silently-handled edge case.
    """

    if name not in TOOL_REGISTRY:
        raise KeyError(f"Unknown tool: {name}")
    _, handler = TOOL_REGISTRY[name]
    return await handler(context, input_data)
