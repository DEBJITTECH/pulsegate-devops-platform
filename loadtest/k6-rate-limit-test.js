import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "20s", target: 10 },
    { duration: "40s", target: 35 },
    { duration: "20s", target: 0 },
  ],
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:8000";

export function setup() {
  http.post(
    `${BASE_URL}/api/v1/webhooks`,
    JSON.stringify({
      tenant_id: "loadtest-tenant",
      target_url: "https://hooks.example.com/loadtest",
      rate_limit_per_min: 120,
    }),
    { headers: { "Content-Type": "application/json" } }
  );
}

export default function () {
  const res = http.post(
    `${BASE_URL}/api/v1/events`,
    JSON.stringify({
      tenant_id: "loadtest-tenant",
      event_type: "order.created",
      payload: { ts: Date.now() },
    }),
    { headers: { "Content-Type": "application/json" } }
  );

  check(res, {
    "accepted or throttled": (r) => r.status === 202 || r.status === 429,
  });
  sleep(0.2);
}
