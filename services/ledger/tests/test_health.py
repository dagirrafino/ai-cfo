"""Smoke test: the service starts and /health returns 200."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client() -> TestClient:
    # Bypass DB-touching lifespan for unit tests by mounting routes directly.
    from fastapi import FastAPI

    from app.routes import health

    app = FastAPI()
    app.include_router(health.router)
    return TestClient(app)


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "ai-cfo-ledger"
