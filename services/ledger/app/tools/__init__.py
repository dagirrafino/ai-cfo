"""Tool registry — typed Python functions that the LLM may call.

The AI service receives tool definitions from ``TOOL_REGISTRY`` and dispatches
``execute_tool`` for each tool call. Numbers in any AI response must trace back
to a tool result via ``source_transaction_ids``.

Phase 0 ships an empty registry; Phase 1 + Phase 2 land the ~25 tools listed in
PRD §6.1.
"""

from app.tools.tool_registry import TOOL_REGISTRY, execute_tool, get_tool_definitions

__all__ = ["TOOL_REGISTRY", "execute_tool", "get_tool_definitions"]
