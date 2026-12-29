"""Chat orchestration endpoint — Phase 2 real implementation."""

from __future__ import annotations

from typing import Any

import structlog
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth import require_internal_key
from app.chains.chat_chain import (
    ChatRequest,
    MessageItem,
    WorkspaceInfo,
    run_chat,
)

log = structlog.get_logger(__name__)

router = APIRouter(dependencies=[Depends(require_internal_key)])


class MessageIn(BaseModel):
    role: str
    content: str


class WorkspaceIn(BaseModel):
    name: str
    vertical: str | None = None
    currency: str = "USD"
    founder_name: str | None = None


class ChatRequestIn(BaseModel):
    workspace_id: str
    user_id: str
    message: str
    history: list[MessageIn] = []
    workspace: WorkspaceIn


class ChatResponseOut(BaseModel):
    content: str
    citations: list[dict[str, Any]] = []
    tool_calls: list[str] = []
    verification_ok: bool = True
    issues: list[str] = []
    error: str | None = None


@router.post("/chat", response_model=ChatResponseOut)
async def chat(body: ChatRequestIn) -> ChatResponseOut:
    log.info("chat.request", workspace_id=body.workspace_id, msg_len=len(body.message))

    req = ChatRequest(
        workspace_id=body.workspace_id,
        user_id=body.user_id,
        message=body.message,
        history=[MessageItem(role=m.role, content=m.content) for m in body.history],
        workspace=WorkspaceInfo(
            name=body.workspace.name,
            vertical=body.workspace.vertical,
            currency=body.workspace.currency,
            founder_name=body.workspace.founder_name,
        ),
    )

    try:
        result = await run_chat(req)
    except Exception as exc:
        log.error("chat.error", error=str(exc))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Chat chain failed: {exc}",
        ) from exc

    return ChatResponseOut(
        content=result.content,
        citations=result.citations,
        tool_calls=result.tool_calls,
        verification_ok=result.verification_ok,
        issues=result.issues,
        error=result.error,
    )


@router.post("/digest/{workspace_id}")
async def digest(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Weekly digest lands in Phase 3",
    )


@router.post("/insights/{workspace_id}")
async def insights(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Proactive insights land in Phase 3",
    )
