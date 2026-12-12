"""Unit and integration tests for PulseGate API and Redis/memory rate limiting."""

from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

os.environ["AUTO_INIT_DB"] = "true"
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["REDIS_URL"] = ""

from app.db import init_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    init_db()
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_metrics(client: TestClient):
    res = client.get("/healthz")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json()["database"] is True

    metrics = client.get("/metrics")
    assert metrics.status_code == 200
    assert "pulsegate_http_requests_total" in metrics.text


def test_webhook_registration_and_rate_limiting(client: TestClient):
    create_res = client.post(
        "/api/v1/webhooks",
        json={
            "tenant_id": "acme-payments",
            "target_url": "https://hooks.example.com/ingest",
            "rate_limit_per_min": 2,
        },
    )
    assert create_res.status_code == 201
    webhook_id = create_res.json()["id"]

    # First two events should succeed
    for _ in range(2):
        ev = client.post(
            "/api/v1/events",
            json={
                "tenant_id": "acme-payments",
                "event_type": "invoice.paid",
                "payload": {"amount": 4900},
            },
        )
        assert ev.status_code == 202
        assert ev.json()["status"] == "delivered"

    # Third event in same window must be throttled with 429
    throttled = client.post(
        "/api/v1/events",
        json={
            "tenant_id": "acme-payments",
            "event_type": "invoice.paid",
            "payload": {"amount": 4900},
        },
    )
    assert throttled.status_code == 429

    stats = client.get("/api/v1/stats").json()
    assert stats["delivered_events"] >= 2
    assert stats["throttled_events"] >= 1

    del_res = client.delete(f"/api/v1/webhooks/{webhook_id}")
    assert del_res.status_code == 204
