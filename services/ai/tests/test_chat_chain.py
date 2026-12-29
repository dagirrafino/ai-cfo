"""Tests for the chat loop with a scripted model and ledger."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

from app.chains import chat_chain
from app.chains.chat_chain import UNVERIFIED_ANSWER, ChatRequest, WorkspaceInfo, run_chat


def _text(text: str) -> SimpleNamespace:
    return SimpleNamespace(
        stop_reason="end_turn", content=[SimpleNamespace(type="text", text=text)]
    )


def _tool_call(name: str, **tool_input: Any) -> SimpleNamespace:
    block = SimpleNamespace(type="tool_use", id="call_1", name=name, input=tool_input)
    return SimpleNamespace(stop_reason="tool_use", content=[block])


@pytest.fixture
def ask(monkeypatch: pytest.MonkeyPatch) -> Any:
    async def run(*replies: SimpleNamespace, message: str = "How long is my runway?") -> Any:
        script = iter(replies)

        async def create(**_: Any) -> SimpleNamespace:
            return next(script)

        async def call_tool(*_: Any) -> dict[str, Any]:
            return {"result": {"months": 8.3, "cash_balance": "50000.00"}}

        async def tool_definitions() -> list[dict[str, Any]]:
            return [{"name": "get_runway"}]

        settings = SimpleNamespace(
            anthropic_api_key="test", model_reasoning="test", number_match_tolerance=0.02
        )
        client = SimpleNamespace(messages=SimpleNamespace(create=create))
        monkeypatch.setattr(chat_chain, "get_settings", lambda: settings)
        monkeypatch.setattr(chat_chain.anthropic, "AsyncAnthropic", lambda **_: client)
        monkeypatch.setattr(chat_chain, "call_tool", call_tool)
        monkeypatch.setattr(chat_chain, "_get_tool_definitions", tool_definitions)
        workspace = WorkspaceInfo(name="Acme", vertical=None, currency="USD")
        return await run_chat(ChatRequest("w", "u", message, [], workspace))

    return run


async def test_answer_from_a_tool_result_is_shown(ask: Any) -> None:
    result = await ask(_tool_call("get_runway"), _text("Your runway is 8.3 months."))
    assert result.content == "Your runway is 8.3 months."
    assert result.verification_ok is True
    assert result.tool_calls == ["get_runway"]


async def test_wrong_number_is_never_shown(ask: Any) -> None:
    result = await ask(_tool_call("get_runway"), _text("Your runway is 14 months."))
    assert result.content == UNVERIFIED_ANSWER
    assert result.verification_ok is False


async def test_number_without_a_tool_call_is_never_shown(ask: Any) -> None:
    result = await ask(_text("Your runway is 14 months."))
    assert result.content == UNVERIFIED_ANSWER


async def test_tool_arguments_may_be_repeated(ask: Any) -> None:
    result = await ask(
        _tool_call("get_runway", lookback_days=90),
        _text("Over the last 90 days, your runway is 8.3 months."),
    )
    assert result.verification_ok is True
