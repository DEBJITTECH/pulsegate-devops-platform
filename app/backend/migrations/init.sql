-- Idempotent PostgreSQL schema migration executed by Kubernetes PreSync Job
CREATE TABLE IF NOT EXISTS webhook_endpoints (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    target_url VARCHAR(512) NOT NULL,
    rate_limit_per_min INTEGER NOT NULL DEFAULT 60,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_webhook_endpoints_tenant_id
    ON webhook_endpoints (tenant_id);

CREATE TABLE IF NOT EXISTS delivery_logs (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_delivery_logs_tenant_id
    ON delivery_logs (tenant_id);
