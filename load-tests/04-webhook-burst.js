import http from "k6/http";
import { check } from "k6";

// Scenario 4: Stripe Webhook burst (1,000 duplicate/idempotency events)
export const options = {
  scenarios: {
    webhook_burst: {
      executor: "constant-arrival-rate",
      rate: 1000,
      timeUnit: "1m",
      duration: "1m",
      preAllocatedVUs: 50,
      maxVUs: 150,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:4000/api/v1";

export default function () {
  const res = http.post(
    `${BASE_URL}/webhooks/stripe`,
    JSON.stringify({ id: "evt_k6_idempotency_test", type: "payment_intent.succeeded", data: { object: {} } }),
    { headers: { "Content-Type": "application/json", "Stripe-Signature": __ENV.STRIPE_TEST_SIG || "invalid" } }
  );
  check(res, { "handled without 5xx": (r) => r.status < 500 });
}
