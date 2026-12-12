import React, { useEffect, useState } from "react";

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
  const [message, setMessage] = useState("");

  async function refreshAll() {
    try {
      const [sRes, wRes, lRes] = await Promise.all([
        fetch("/api/v1/stats"),
        fetch("/api/v1/webhooks"),
        fetch("/api/v1/logs?limit=15"),
      ]);
      if (sRes.ok) setStats(await sRes.json());
      if (wRes.ok) setWebhooks(await wRes.json());
      if (lRes.ok) setLogs(await lRes.json());
    } catch {
      setMessage("Unable to reach PulseGate API.");
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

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
      setMessage(`Registered webhook for tenant '${tenantId}'.`);
      refreshAll();
    } else {
      const err = await res.json();
      setMessage(err.detail || "Failed to register webhook.");
    }
  }

  async function handleSendEvent(e) {
    e.preventDefault();
    const res = await fetch("/api/v1/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenant_id: tenantId,
        event_type: eventType,
        payload: { source: "pulsegate-ui" },
      }),
    });
    const body = await res.json();
    if (res.status === 202) {
      setMessage(`Delivered event #${body.delivery_id}. Remaining quota: ${body.remaining_quota}`);
    } else if (res.status === 429) {
      setMessage(`Throttled (HTTP 429): ${body.detail}`);
    } else {
      setMessage(body.detail || "Request failed.");
    }
    refreshAll();
  }

  async function handleDelete(id) {
    await fetch(`/api/v1/webhooks/${id}`, { method: "DELETE" });
    refreshAll();
  }

  return (
    <div className="container">
      <div className="header">
        <div>
          <h1 style={{ margin: 0 }}>PulseGate</h1>
          <p style={{ margin: "0.3rem 0 0", color: "#94a3b8" }}>
            Cloud-Native API Rate Limiter &amp; Webhook Delivery Gateway
          </p>
        </div>
        <span className="badge">EKS • Redis • RDS • DevSecOps • GitOps</span>
      </div>

      {message && <div className="notice">{message}</div>}

      <div className="grid-3">
        <div className="card">
          <div style={{ color: "#94a3b8" }}>Registered Webhooks</div>
          <div className="stat-value">{stats.registered_webhooks}</div>
        </div>
        <div className="card">
          <div style={{ color: "#94a3b8" }}>Delivered Events</div>
          <div className="stat-value" style={{ color: "#4ade80" }}>
            {stats.delivered_events}
          </div>
        </div>
        <div className="card">
          <div style={{ color: "#94a3b8" }}>Throttled (HTTP 429)</div>
          <div className="stat-value" style={{ color: "#f87171" }}>
            {stats.throttled_events}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <form className="card form-row" onSubmit={handleCreateWebhook}>
          <h3 style={{ margin: "0 0 0.25rem" }}>1. Register Tenant Webhook</h3>
          <input
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            placeholder="Tenant ID"
            required
          />
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="Target URL"
            required
          />
          <input
            type="number"
            min="1"
            max="10000"
            value={rateLimit}
            onChange={(e) => setRateLimit(e.target.value)}
            placeholder="Requests / min"
            required
          />
          <button type="submit">Save Webhook Target</button>
        </form>

        <form className="card form-row" onSubmit={handleSendEvent}>
          <h3 style={{ margin: "0 0 0.25rem" }}>2. Test Rate-Limited Event Ingest</h3>
          <input
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            placeholder="Tenant ID"
            required
          />
          <input
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            placeholder="Event type"
            required
          />
          <button type="submit">Send Test Event</button>
        </form>
      </div>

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
                <td>{w.tenant_id}</td>
                <td>{w.target_url}</td>
                <td>{w.rate_limit_per_min}</td>
                <td>
                  <button className="danger" onClick={() => handleDelete(w.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {webhooks.length === 0 && (
              <tr>
                <td colSpan="4" style={{ color: "#64748b" }}>
                  No webhook targets registered yet.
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
              <th>Tenant</th>
              <th>Event</th>
              <th>Status</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{log.tenant_id}</td>
                <td>{log.event_type}</td>
                <td className={log.status === "delivered" ? "pill-ok" : "pill-warn"}>
                  {log.status}
                </td>
                <td>{log.detail}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan="4" style={{ color: "#64748b" }}>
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
