import React, { useEffect, useMemo, useState } from "react";

export default function App() {
  const [stats, setStats] = useState({
    registered_webhooks: 0,
    delivered_events: 0,
    throttled_events: 0,
  });
  const [webhooks, setWebhooks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [tenantId, setTenantId] = useState("acme-payments");
  const [targetUrl, setTargetUrl] = useState("https://hooks.example.com/events");
  const [rateLimit, setRateLimit] = useState(5);
  const [eventType, setEventType] = useState("invoice.paid");
  const [notice, setNotice] = useState({ text: "", tone: "info" });
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [flowState, setFlowState] = useState("idle"); // idle | delivered | throttled
  const [hoveredLog, setHoveredLog] = useState(null);
  const [busyBurst, setBusyBurst] = useState(false);

  async function refreshAll() {
    try {
      const [sRes, wRes, lRes] = await Promise.all([
        fetch("/api/v1/stats"),
        fetch("/api/v1/webhooks"),
        fetch("/api/v1/logs?limit=24"),
      ]);
      if (sRes.ok) setStats(await sRes.json());
      if (wRes.ok) setWebhooks(await wRes.json());
      if (lRes.ok) setLogs(await lRes.json());
    } catch {
      setNotice({ text: "Unable to reach PulseGate API.", tone: "warn" });
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(refreshAll, 3000);
    return () => clearInterval(timer);
  }, [autoRefresh]);

  const totalEvents = stats.delivered_events + stats.throttled_events;
  const allowRate = totalEvents > 0 ? Math.round((stats.delivered_events / totalEvents) * 100) : 100;

  // Compute SVG donut ring stroke offsets
  const donutMetrics = useMemo(() => {
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    const deliveredRatio = totalEvents > 0 ? stats.delivered_events / totalEvents : 1;
    const deliveredDash = deliveredRatio * circumference;
    return { radius, circumference, deliveredDash };
  }, [stats.delivered_events, totalEvents]);

  async function handleCreateWebhook(e) {
    e.preventDefault();
    const res = await fetch("/api/v1/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenant_id: tenantId,
        target_url: targetUrl,
        rate_limit_per_min: Number(rateLimit),
      }),
    });
    if (res.ok) {
      setNotice({ text: `Registered webhook for '${tenantId}' (${rateLimit} req/min).`, tone: "ok" });
      refreshAll();
    } else {
      const err = await res.json();
      setNotice({ text: err.detail || "Failed to register webhook.", tone: "warn" });
    }
  }

  async function dispatchSingleEvent() {
    const res = await fetch("/api/v1/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenant_id: tenantId,
        event_type: eventType,
        payload: { source: "pulsegate-ui", ts: Date.now() },
      }),
    });
    const body = await res.json();
    if (res.status === 202) {
      setFlowState("delivered");
      setNotice({
        text: `202 ACCEPTED — Event #${body.delivery_id} delivered. Remaining quota: ${body.remaining_quota}`,
        tone: "ok",
      });
    } else if (res.status === 429) {
      setFlowState("throttled");
      setNotice({
        text: `429 TOO MANY REQUESTS — Redis rate limiter throttled '${tenantId}'.`,
        tone: "warn",
      });
    } else {
      setFlowState("idle");
      setNotice({ text: body.detail || "Request failed.", tone: "warn" });
    }
    return res.status;
  }

  async function handleSendEvent(e) {
    e.preventDefault();
    await dispatchSingleEvent();
    refreshAll();
  }

  async function handleBurstSimulation() {
    setBusyBurst(true);
    let okCount = 0;
    let throttledCount = 0;
    for (let i = 0; i < 6; i += 1) {
      const status = await dispatchSingleEvent();
      if (status === 202) okCount += 1;
      if (status === 429) throttledCount += 1;
    }
    setNotice({
      text: `Burst complete (6 events): ${okCount} delivered (202), ${throttledCount} throttled (429).`,
      tone: throttledCount > 0 ? "warn" : "ok",
    });
    await refreshAll();
    setBusyBurst(false);
  }

  async function handleDelete(id) {
    await fetch(`/api/v1/webhooks/${id}`, { method: "DELETE" });
    setNotice({ text: `Removed webhook #${id}.`, tone: "info" });
    refreshAll();
  }

  const orderedTimeline = useMemo(() => [...logs].reverse(), [logs]);

  return (
    <div className="container">
      <header className="header">
        <div className="brand-row">
          <div className="brand-logo">PG</div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.45rem" }}>PulseGate Control Plane</h1>
            <p style={{ margin: "0.2rem 0 0", color: "#94a3b8", fontSize: "0.86rem" }}>
              Interactive API Rate Limiter &amp; Webhook Delivery Gateway
            </p>
          </div>
        </div>
        <div className="header-controls">
          <span className="status-pill">
            <span className="pulse-dot" /> Live Telemetry
          </span>
          <button
            type="button"
            className="secondary"
            onClick={() => setAutoRefresh((v) => !v)}
          >
            Auto-Refresh: {autoRefresh ? "ON (3s)" : "OFF"}
          </button>
          <a
            href="/metrics"
            target="_blank"
            rel="noreferrer"
            style={{
              color: "#38bdf8",
              textDecoration: "none",
              fontSize: "0.85rem",
              fontWeight: 600,
              padding: "0.45rem 0.7rem",
            }}
          >
            /metrics ↗
          </a>
        </div>
      </header>

      {notice.text && (
        <div className={`notice ${notice.tone}`}>
          <span>{notice.text}</span>
          <button
            type="button"
            className="secondary"
            style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }}
            onClick={() => setNotice({ text: "", tone: "info" })}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid-4">
        <div className="card">
          <div className="stat-label">Registered Tenants</div>
          <div className="stat-value" style={{ color: "#38bdf8" }}>
            {stats.registered_webhooks}
          </div>
          <div className="stat-sub">Stored in PostgreSQL</div>
        </div>
        <div className="card">
          <div className="stat-label">Delivered Events (202)</div>
          <div className="stat-value" style={{ color: "#4ade80" }}>
            {stats.delivered_events}
          </div>
          <div className="stat-sub">Passed Redis sliding window</div>
        </div>
        <div className="card">
          <div className="stat-label">Throttled Events (429)</div>
          <div className="stat-value" style={{ color: "#f87171" }}>
            {stats.throttled_events}
          </div>
          <div className="stat-sub">Blocked at rate-limit gate</div>
        </div>
        <div className="card">
          <div className="stat-label">Allow Rate</div>
          <div className="stat-value" style={{ color: "#a78bfa" }}>
            {allowRate}%
          </div>
          <div className="stat-sub">{totalEvents} total ingested</div>
        </div>
      </div>

      {/* Live Interactive Request Flow */}
      <div className="card flow-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Interactive Live Request Path</h3>
          <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
            Last decision:{" "}
            <strong style={{ color: flowState === "throttled" ? "#f87171" : "#4ade80" }}>
              {flowState === "idle"
                ? "Send an event to animate path"
                : flowState === "delivered"
                ? "202 Delivered → Redis + PostgreSQL"
                : "429 Blocked at Redis Rate Limiter"}
            </strong>
          </span>
        </div>
        <div className="flow-nodes">
          <div className={`flow-node ${flowState !== "idle" ? "active-ok" : ""}`}>
            <div className="flow-node-title">1. React UI / Client</div>
            <div className="flow-node-sub">POST /api/v1/events</div>
          </div>
          <span className="flow-arrow">→</span>
          <div className={`flow-node ${flowState !== "idle" ? "active-ok" : ""}`}>
            <div className="flow-node-title">2. FastAPI Gateway</div>
            <div className="flow-node-sub">Validates tenant &amp; metrics</div>
          </div>
          <span className="flow-arrow">→</span>
          <div
            className={`flow-node ${
              flowState === "delivered"
                ? "active-ok"
                : flowState === "throttled"
                ? "active-warn"
                : ""
            }`}
          >
            <div className="flow-node-title">3. Redis Limiter</div>
            <div className="flow-node-sub">
              {flowState === "throttled" ? "Quota exceeded (429)" : "Atomic INCR + TTL"}
            </div>
          </div>
          <span className="flow-arrow">→</span>
          <div
            className={`flow-node ${
              flowState === "delivered"
                ? "active-ok"
                : flowState === "throttled"
                ? "active-warn"
                : ""
            }`}
          >
            <div className="flow-node-title">4. PostgreSQL Audit</div>
            <div className="flow-node-sub">Logs delivery outcome</div>
          </div>
        </div>
      </div>

      {/* Graphical Visualizations: Timeline + Donut Ring */}
      <div className="grid-visuals">
        <div className="card">
          <h3 style={{ margin: "0 0 0.35rem", fontSize: "1rem" }}>
            Live Event Stream Timeline (Hover Bars)
          </h3>
          <p style={{ margin: "0 0 0.85rem", fontSize: "0.8rem", color: "#94a3b8" }}>
            Last {orderedTimeline.length} ingested events (green = 202 delivered, red = 429 throttled)
          </p>
          <svg
            viewBox="0 0 520 130"
            width="100%"
            height="135"
            style={{ background: "#090f1d", borderRadius: "10px", padding: "6px" }}
          >
            <line x1="10" y1="110" x2="510" y2="110" stroke="#1e293b" strokeWidth="1.5" />
            {orderedTimeline.length === 0 && (
              <text x="260" y="68" textAnchor="middle" fill="#64748b" fontSize="13">
                Register a webhook &amp; send events to see live bars
              </text>
            )}
            {orderedTimeline.map((item, idx) => {
              const barW = 16;
              const gap = 5;
              const x = 14 + idx * (barW + gap);
              const isOk = item.status === "delivered";
              const barH = isOk ? 78 : 48;
              const y = 110 - barH;
              return (
                <g
                  key={item.id}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHoveredLog(item)}
                  onMouseLeave={() => setHoveredLog(null)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="4"
                    fill={isOk ? "#34d399" : "#f87171"}
                    opacity={hoveredLog?.id === item.id ? 1 : 0.85}
                  />
                </g>
              );
            })}
          </svg>
          <div className="tooltip-box">
            {hoveredLog ? (
              <span>
                <strong>#{hoveredLog.id}</strong> • Tenant: <code>{hoveredLog.tenant_id}</code> •{" "}
                <code>{hoveredLog.event_type}</code> →{" "}
                <strong style={{ color: hoveredLog.status === "delivered" ? "#4ade80" : "#f87171" }}>
                  {hoveredLog.status}
                </strong>{" "}
                ({hoveredLog.detail})
              </span>
            ) : (
              <span style={{ color: "#64748b" }}>
                Hover any bar above to inspect its tenant, event type, and Redis decision.
              </span>
            )}
          </div>
        </div>

        <div className="card">
          <h3 style={{ margin: "0 0 0.35rem", fontSize: "1rem" }}>
            Traffic Decision Breakdown
          </h3>
          <p style={{ margin: "0 0 0.6rem", fontSize: "0.8rem", color: "#94a3b8" }}>
            Real-time ratio of allowed vs. rate-limited webhook requests
          </p>
          <div className="donut-wrap">
            <svg width="128" height="128" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r={donutMetrics.radius}
                fill="none"
                stroke="#f87171"
                strokeWidth="14"
              />
              <circle
                cx="60"
                cy="60"
                r={donutMetrics.radius}
                fill="none"
                stroke="#34d399"
                strokeWidth="14"
                strokeDasharray={`${donutMetrics.deliveredDash} ${donutMetrics.circumference}`}
                transform="rotate(-90 60 60)"
                style={{ transition: "stroke-dasharray 0.35s ease" }}
              />
              <text
                x="60"
                y="57"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="18"
                fontWeight="800"
              >
                {allowRate}%
              </text>
              <text x="60" y="74" textAnchor="middle" fill="#94a3b8" fontSize="10">
                Allowed
              </text>
            </svg>
            <div>
              <div className="legend-item">
                <span className="legend-swatch" style={{ background: "#34d399" }} />
                <span>Delivered (202): <strong>{stats.delivered_events}</strong></span>
              </div>
              <div className="legend-item">
                <span className="legend-swatch" style={{ background: "#f87171" }} />
                <span>Throttled (429): <strong>{stats.throttled_events}</strong></span>
              </div>
              <div className="legend-item">
                <span className="legend-swatch" style={{ background: "#38bdf8" }} />
                <span>Active Targets: <strong>{stats.registered_webhooks}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Controls */}
      <div className="grid-2">
        <form className="card form-row" onSubmit={handleCreateWebhook}>
          <h3 style={{ margin: "0 0 0.25rem" }}>1. Register Tenant Webhook</h3>
          <label className="field-label">Tenant ID</label>
          <input
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            placeholder="acme-payments"
            required
          />
          <label className="field-label">Webhook Destination URL</label>
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://hooks.example.com/events"
            required
          />
          <label className="field-label">Rate Limit (Requests / Minute)</label>
          <input
            type="number"
            min="1"
            max="10000"
            value={rateLimit}
            onChange={(e) => setRateLimit(e.target.value)}
            required
          />
          <button type="submit">Save Webhook Target</button>
        </form>

        <form className="card form-row" onSubmit={handleSendEvent}>
          <h3 style={{ margin: "0 0 0.25rem" }}>2. Test &amp; Stress Rate Limiter</h3>
          <label className="field-label">Target Tenant ID</label>
          <input
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            placeholder="acme-payments"
            required
          />
          <label className="field-label">Event Type</label>
          <input
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            placeholder="invoice.paid"
            required
          />
          <div className="btn-row" style={{ marginTop: "0.4rem" }}>
            <button type="submit">Send 1 Event</button>
            <button
              type="button"
              className="burst"
              disabled={busyBurst}
              onClick={handleBurstSimulation}
            >
              {busyBurst ? "Sending Burst..." : "⚡ Simulate 6x Burst"}
            </button>
          </div>
          <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
            Tip: Register a tenant with limit <strong>3</strong>, then click{" "}
            <strong>Simulate 6x Burst</strong> to trigger HTTP 429 throttling live.
          </span>
        </form>
      </div>

      {/* Tables */}
      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <h3 style={{ marginTop: 0 }}>Active Webhook Targets</h3>
        <table>
          <thead>
            <tr>
              <th>Tenant</th>
              <th>Target URL</th>
              <th>Limit / min</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {webhooks.map((w) => (
              <tr key={w.id}>
                <td><strong>{w.tenant_id}</strong></td>
                <td>{w.target_url}</td>
                <td>{w.rate_limit_per_min} req/min</td>
                <td>
                  <button type="button" className="danger" onClick={() => handleDelete(w.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {webhooks.length === 0 && (
              <tr>
                <td colSpan="4" style={{ color: "#64748b" }}>
                  No webhook targets registered yet. Use Form 1 above to add one!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Recent Delivery &amp; Rate-Limit Audit Log</h3>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Tenant</th>
              <th>Event</th>
              <th>Status</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {logs.slice(0, 12).map((log) => (
              <tr key={log.id}>
                <td>#{log.id}</td>
                <td>{log.tenant_id}</td>
                <td><code>{log.event_type}</code></td>
                <td>
                  <span className={log.status === "delivered" ? "pill-ok" : "pill-warn"}>
                    {log.status}
                  </span>
                </td>
                <td>{log.detail}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan="5" style={{ color: "#64748b" }}>
                  No events ingested yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
