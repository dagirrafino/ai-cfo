"""Citation builder — turns tool results into UI-renderable Citation objects.

A Citation identifies the source of a number so the UI can show a tooltip or
link back to the transactions that produced it.
"""

from __future__ import annotations

from typing import Any


def build_citations(tool_results: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Convert a list of tool result dicts into citation objects for the UI.

    Each citation contains:
    - ``tool_name``:  which tool produced this value
    - ``metric``:     human-readable name of the primary metric
    - ``value``:      the headline number (as string, pre-formatted)
    - ``currency``:   ISO code if applicable
    - ``computed_at``: ISO timestamp from the tool result
    - ``source_count``: number of transactions this was computed from
    - ``assumptions``:  list of assumption strings from the tool
    """
    citations: list[dict[str, Any]] = []

    for entry in tool_results:
        tool_name = entry.get("tool_name", "unknown")
        result = entry.get("result", {})

        citation: dict[str, Any] = {
            "tool_name": tool_name,
            "computed_at": result.get("computed_at"),
            "source_count": len(result.get("source_transaction_ids", [])),
            "assumptions": result.get("assumptions", []),
            "currency": result.get("currency", "USD"),
        }

        # Extract the headline metric per tool type
        if tool_name == "get_runway":
            months = result.get("months")
            citation["metric"] = "Runway"
            citation["value"] = (
                "∞ months (profitable)"
                if months is not None and float(months) >= 999
                else f"{months} months"
            )

        elif tool_name == "get_cash_balance":
            citation["metric"] = "Cash Balance"
            citation["value"] = result.get("total")

        elif tool_name == "get_burn_rate":
            citation["metric"] = "Net Burn (30d)"
            citation["value"] = result.get("net_burn")

        elif tool_name == "get_mrr":
            citation["metric"] = "MRR"
            citation["value"] = result.get("mrr")

        elif tool_name == "search_transactions":
            count = result.get("total_count", 0)
            query = result.get("query", "")
            citation["metric"] = f'Transactions matching "{query}"'
            citation["value"] = f"{count} transaction(s)"

        else:
            citation["metric"] = tool_name
            citation["value"] = None

        citations.append(citation)

    return citations
