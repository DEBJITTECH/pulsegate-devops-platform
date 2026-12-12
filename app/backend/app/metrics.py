"""Prometheus metrics definitions for PulseGate API and webhook ingestion."""

from prometheus_client import Counter, Histogram

HTTP_REQUESTS_TOTAL = Counter(
    "pulsegate_http_requests_total",
    "Total HTTP requests handled by PulseGate",
    ["method", "path", "status"],
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "pulsegate_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5),
)

RATE_LIMIT_DECISIONS_TOTAL = Counter(
    "pulsegate_rate_limit_decisions_total",
    "Total rate-limit decisions partitioned by tenant and decision",
    ["tenant_id", "decision"],
)

WEBHOOK_DELIVERIES_TOTAL = Counter(
    "pulsegate_webhook_deliveries_total",
    "Webhook delivery outcomes",
    ["tenant_id", "status"],
)
