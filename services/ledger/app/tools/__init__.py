"""Tool registry — typed Python functions that the LLM may call.

The AI service receives tool definitions from ``TOOL_REGISTRY`` and dispatches
``execute_tool`` for each tool call. Numbers in any AI response must trace back
to a tool result via ``source_transaction_ids``.

Each module registers its tools in ``tool_registry`` when imported.
"""

from app.tools.tool_registry import TOOL_REGISTRY, execute_tool, get_tool_definitions

__all__ = ["TOOL_REGISTRY", "execute_tool", "get_tool_definitions"]
