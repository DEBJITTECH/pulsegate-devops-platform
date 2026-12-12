"""PulseGate FastAPI application: API rate-limiting and webhook delivery gateway."""

from __future__ import annotations

import os
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from .db import DeliveryLog, WebhookEndpoint, check_db_health, get_db, init_db
from .metrics import (
    HTTP_REQUEST_DURATION_SECONDS,
    HTTP_REQUESTS_TOTAL,
    RATE_LIMIT_DECISIONS_TOTAL,
    WEBHOOK_DELIVERIES_TOTAL,
)
from .rate_limiter import RateLimiter

rate_limiter = RateLimiter()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize schema on startup when AUTO_INIT_DB is enabled."""
    if os.getenv("AUTO_INIT_DB", "true").lower() == "true":
        init_db()
    yield


app = FastAPI(
    title="PulseGate API",
    version="1.0.0",
    description="Cloud-native API rate-limiter and webhook delivery gateway",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def prometheus_http_middleware(request: Request, call_next):
    """Record per-route HTTP request count and duration."""
    start = time.perf_counter()
    response = await call_next(request)
    elapsed = time.perf_counter() - start
    route = request.scope.get("route")
    path = route.path if route else request.url.path
    if path != "/metrics":
        HTTP_REQUESTS_TOTAL.labels(
            method=request.method, path=path, status=str(response.status_code)
        ).inc()
        HTTP_REQUEST_DURATION_SECONDS.labels(method=request.method, path=path).observe(elapsed)
    return response


class WebhookCreate(BaseModel):
    tenant_id: str = Field(..., min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    target_url: str = Field(..., min_length=8, max_length=512)
    rate_limit_per_min: int = Field(default=30, ge=1, le=10000)


class EventIngest(BaseModel):
    tenant_id: str = Field(..., min_length=2, max_length=64)
    event_type: str = Field(..., min_length=2, max_length=128)
    payload: dict[str, Any] = Field(default_factory=dict)


@app.get("/healthz")
def healthz():
    """Liveness probe."""
    return {"status": "ok", "service": "pulsegate-api"}


@app.get("/readyz")
def readyz():
    """Readiness probe verifying database and Redis connectivity."""
    db_ok = check_db_health()
    redis_ok = rate_limiter.ping()
    if not db_ok or not redis_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"database": db_ok, "redis": redis_ok},
        )
    return {"status": "ready", "database": db_ok, "redis": redis_ok}


@app.get("/metrics")
def metrics():
    """Prometheus scrape endpoint."""
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.get("/api/v1/webhooks")
def list_webhooks(db: Session = Depends(get_db)):
    """List registered webhook targets."""
    rows = db.scalars(select(WebhookEndpoint).order_by(desc(WebhookEndpoint.id))).all()
    return [
        {
            "id": row.id,
            "tenant_id": row.tenant_id,
            "target_url": row.target_url,
            "rate_limit_per_min": row.rate_limit_per_min,
            "created_at": row.created_at.isoformat(),
        }
        for row in rows
    ]


@app.post("/api/v1/webhooks", status_code=status.HTTP_201_CREATED)
def create_webhook(payload: WebhookCreate, db: Session = Depends(get_db)):
    """Register or update a tenant webhook target."""
    if not payload.target_url.startswith(("http://", "https://")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="target_url must start with http:// or https://",
        )
    endpoint = WebhookEndpoint(
        tenant_id=payload.tenant_id,
        target_url=payload.target_url,
        rate_limit_per_min=payload.rate_limit_per_min,
    )
    db.add(endpoint)
    db.commit()
    db.refresh(endpoint)
    return {
        "id": endpoint.id,
        "tenant_id": endpoint.tenant_id,
        "target_url": endpoint.target_url,
        "rate_limit_per_min": endpoint.rate_limit_per_min,
    }


@app.delete("/api/v1/webhooks/{webhook_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_webhook(webhook_id: int, db: Session = Depends(get_db)):
    """Remove a registered webhook target."""
    endpoint = db.get(WebhookEndpoint, webhook_id)
    if endpoint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Webhook not found")
    db.delete(endpoint)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/v1/events", status_code=status.HTTP_202_ACCEPTED)
def ingest_event(event: EventIngest, response: Response, db: Session = Depends(get_db)):
    """Enforce per-tenant Redis rate limit and record webhook delivery decision."""
    endpoint = db.scalar(
        select(WebhookEndpoint)
        .where(WebhookEndpoint.tenant_id == event.tenant_id)
        .order_by(desc(WebhookEndpoint.id))
    )
    if endpoint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No webhook registered for tenant '{event.tenant_id}'",
        )

    rl = rate_limiter.check(event.tenant_id, endpoint.rate_limit_per_min)
    response.headers["X-RateLimit-Limit"] = str(rl.limit)
    response.headers["X-RateLimit-Remaining"] = str(rl.remaining)
    response.headers["X-RateLimit-Reset"] = str(rl.reset_in_seconds)

    if not rl.allowed:
        RATE_LIMIT_DECISIONS_TOTAL.labels(tenant_id=event.tenant_id, decision="throttled").inc()
        WEBHOOK_DELIVERIES_TOTAL.labels(tenant_id=event.tenant_id, status="rate_limited").inc()
        db.add(
            DeliveryLog(
                tenant_id=event.tenant_id,
                event_type=event.event_type,
                status="rate_limited",
                detail=f"Exceeded {rl.limit} req/min; retry in {rl.reset_in_seconds}s",
            )
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded",
            headers={
                "X-RateLimit-Limit": str(rl.limit),
                "X-RateLimit-Remaining": "0",
                "Retry-After": str(rl.reset_in_seconds),
            },
        )

    RATE_LIMIT_DECISIONS_TOTAL.labels(tenant_id=event.tenant_id, decision="allowed").inc()
    WEBHOOK_DELIVERIES_TOTAL.labels(tenant_id=event.tenant_id, status="delivered").inc()
    log = DeliveryLog(
        tenant_id=event.tenant_id,
        event_type=event.event_type,
        status="delivered",
        detail=f"Dispatched to {endpoint.target_url}",
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return {
        "delivery_id": log.id,
        "status": "delivered",
        "tenant_id": event.tenant_id,
        "remaining_quota": rl.remaining,
    }


@app.get("/api/v1/logs")
def list_logs(limit: int = 25, db: Session = Depends(get_db)):
    """Return recent webhook delivery logs."""
    safe_limit = max(1, min(limit, 100))
    rows = db.scalars(select(DeliveryLog).order_by(desc(DeliveryLog.id)).limit(safe_limit)).all()
    return [
        {
            "id": row.id,
            "tenant_id": row.tenant_id,
            "event_type": row.event_type,
            "status": row.status,
            "detail": row.detail,
            "created_at": row.created_at.isoformat(),
        }
        for row in rows
    ]


@app.get("/api/v1/stats")
def get_stats(db: Session = Depends(get_db)):
    """Aggregate summary counters for the PulseGate UI."""
    webhooks_count = db.scalar(select(func.count(WebhookEndpoint.id))) or 0
    delivered_count = (
        db.scalar(
            select(func.count(DeliveryLog.id)).where(DeliveryLog.status == "delivered")
        )
        or 0
    )
    throttled_count = (
        db.scalar(
            select(func.count(DeliveryLog.id)).where(DeliveryLog.status == "rate_limited")
        )
        or 0
    )
    return {
        "registered_webhooks": webhooks_count,
        "delivered_events": delivered_count,
        "throttled_events": throttled_count,
    }
