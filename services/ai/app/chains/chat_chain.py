"""AI CFO chat chain.

Agentic loop:
  1. Build system prompt from workspace context.
  2. Send conversation history + user message to Claude with tool definitions.
  3. Execute any tool_use blocks via the ledger service.
  4. Repeat until stop_reason == "end_turn" (max MAX_TOOL_ROUNDS rounds).
  5. Verify all numbers in the final response against tool results.
  6. Build citations.
  7. Return ChatResponse.

PRD rule §2.3: the LLM never produces numbers — it always calls a tool first.
The verifier enforces this.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import anthropic
import structlog

from app.config import get_settings
from app.ledger_client import call_tool, get_client
from app.verification.citation_builder import build_citations
from app.verification.number_verifier import verify_numbers_in_response

log = structlog.get_logger(__name__)

MAX_TOOL_ROUNDS = 5  # prevent runaway loops

_SYSTEM_TEMPLATE = (Path(__file__).parent.parent / "prompts" / "system_prompt.md").read_text()


# ---------------------------------------------------------------------------
# Request / Response types
# ---------------------------------------------------------------------------

@dataclass
class MessageItem:
    role: str          # 'user' | 'assistant'
    content: str


@dataclass
class WorkspaceInfo:
    name: str
    vertical: str | None
    currency: str
    founder_name: str | None = None


@dataclass
class ChatRequest:
    workspace_id: str
    user_id: str
    message: str
    history: list[MessageItem]
    workspace: WorkspaceInfo


@dataclass
class ChatResponse:
    content: str
    citations: list[dict[str, Any]] = field(default_factory=list)
    tool_calls: list[str] = field(default_factory=list)
    verification_ok: bool = True
    issues: list[str] = field(default_factory=list)
    error: str | None = None


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _build_system_prompt(workspace: WorkspaceInfo) -> str:
    return (
        _SYSTEM_TEMPLATE
        .replace("{{workspace_name}}", workspace.name)
        .replace("{{vertical}}", workspace.vertical or "technology")
        .replace("{{founder_name}}", workspace.founder_name or "Founder")
        .replace("{{location}}", "")
    )


def _history_to_anthropic(history: list[MessageItem]) -> list[dict[str, Any]]:
    """Convert stored message history to Anthropic API format.

    Only user and assistant roles are included. Tool call internals are
    not stored in history; the model gets fresh tool results each turn.
    """
    messages = []
    for msg in history[-20:]:  # cap at 20 messages to manage context
        if msg.role in ("user", "assistant"):
            messages.append({"role": msg.role, "content": msg.content})
    return messages


async def _get_tool_definitions() -> list[dict[str, Any]]:
    """Fetch available tool definitions from the ledger service."""
    try:
        resp = await get_client().get("/internal/ledger/tools")
        resp.raise_for_status()
        return resp.json().get("tools", [])
    except Exception as exc:
        log.warning("chat_chain.tools_fetch_failed", error=str(exc))
        return []


# ---------------------------------------------------------------------------
# Main chain
# ---------------------------------------------------------------------------

async def run_chat(req: ChatRequest) -> ChatResponse:
    """Run the agentic chat loop and return the final response."""

    settings = get_settings()

    if not settings.anthropic_api_key:
        return ChatResponse(
            content=(
                "The AI service is not yet configured — ANTHROPIC_API_KEY is missing. "
                "Add it to the AI service environment and restart."
            ),
            error="ANTHROPIC_API_KEY not set",
        )

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)

    system = _build_system_prompt(req.workspace)
    messages: list[dict[str, Any]] = _history_to_anthropic(req.history)
    messages.append({"role": "user", "content": req.message})

    tool_definitions = await _get_tool_definitions()
    tool_results_collected: list[dict[str, Any]] = []
    tool_names_called: list[str] = []

    log.info(
        "chat_chain.start",
        workspace_id=req.workspace_id,
        tools_available=len(tool_definitions),
        history_len=len(req.history),
    )

    # ---- Agentic loop -------------------------------------------------------
    for round_idx in range(MAX_TOOL_ROUNDS):
        api_kwargs: dict[str, Any] = {
            "model": settings.model_reasoning,
            "max_tokens": 1024,
            "system": system,
            "messages": messages,
        }
        if tool_definitions:
            api_kwargs["tools"] = tool_definitions

        response = await client.messages.create(**api_kwargs)

        log.info(
            "chat_chain.turn",
            round=round_idx,
            stop_reason=response.stop_reason,
            content_blocks=len(response.content),
        )

        if response.stop_reason == "end_turn":
            # Final response
            text = " ".join(
                block.text
                for block in response.content
                if hasattr(block, "text")
            ).strip()
            break

        if response.stop_reason == "tool_use":
            tool_use_blocks = [b for b in response.content if b.type == "tool_use"]
            # Append assistant message (with tool_use blocks) to history
            messages.append({"role": "assistant", "content": response.content})  # type: ignore[arg-type]

            # Execute each requested tool
            tool_result_contents: list[dict[str, Any]] = []
            for block in tool_use_blocks:
                tool_name = block.name
                tool_input = dict(block.input)
                tool_use_id = block.id

                log.info(
                    "chat_chain.tool_call",
                    tool=tool_name,
                    workspace_id=req.workspace_id,
                )
                tool_names_called.append(tool_name)

                try:
                    result_payload = await call_tool(tool_name, req.workspace_id, tool_input)
                    result_json = json.dumps(result_payload, default=str)
                    tool_results_collected.append(
                        {"tool_name": tool_name, "result": result_payload.get("result", {})}
                    )
                except Exception as exc:
                    log.error("chat_chain.tool_error", tool=tool_name, error=str(exc))
                    result_json = json.dumps({"error": str(exc)})

                tool_result_contents.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": tool_use_id,
                        "content": result_json,
                    }
                )

            # Feed tool results back in
            messages.append({"role": "user", "content": tool_result_contents})  # type: ignore[arg-type]

        else:
            # Unexpected stop reason
            text = " ".join(
                getattr(block, "text", "")
                for block in response.content
            ).strip()
            log.warning("chat_chain.unexpected_stop", stop_reason=response.stop_reason)
            break
    else:
        # Exceeded MAX_TOOL_ROUNDS
        text = (
            "I've reached the maximum number of tool calls for this response. "
            "Please try asking a more specific question."
        )

    # ---- Verification -------------------------------------------------------
    flat_results = [r.get("result", r) for r in tool_results_collected]
    verification = verify_numbers_in_response(text, flat_results)

    if not verification.ok:
        log.warning(
            "chat_chain.verification_failed",
            issues=verification.issues,
        )
        # Don't block the response — surface the issue in the metadata

    # ---- Citations ----------------------------------------------------------
    citations = build_citations(tool_results_collected)

    log.info(
        "chat_chain.done",
        workspace_id=req.workspace_id,
        tools_called=tool_names_called,
        verification_ok=verification.ok,
    )

    return ChatResponse(
        content=text,
        citations=citations,
        tool_calls=tool_names_called,
        verification_ok=verification.ok,
        issues=verification.issues,
    )
