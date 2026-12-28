import http from "k6/http";
import { check } from "k6";
import { Counter } from "k6/metrics";

// Scenario 3: CRITICAL — 500 concurrent withdrawal requests near $50,000 global daily cap
// Assert: NEVER more than 25 requests of $2,000 succeed!
const approvedWithdrawals = new Counter("approved_withdrawals");

export const options = {
  scenarios: {
    withdrawal_race: {
      executor: "per-vu-iterations",
      vus: 500,
      iterations: 1,
      maxDuration: "1m",
    },
  },
  thresholds: {
    approved_withdrawals: ["count<=25"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:4000/api/v1";
const TOKEN = __ENV.TEST_VERIFIED_JWT || "";

export default function () {
  const payload = JSON.stringify({
    amountUSD: 2000,
    method: "PAYPAL",
    payoutDetails: { email: `vu${__VU}@example.com` },
    deviceFingerprint: `fp-wd-${__VU}`,
    turnstileToken: "dev-turnstile-token",
  });

  const res = http.post(`${BASE_URL}/withdrawals/request`, payload, {
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
  });

  if (res.status === 201) approvedWithdrawals.add(1);
  check(res, {
    "no 5xx errors": (r) => r.status < 500,
    "expected status": (r) => [201, 400, 403, 409, 429].includes(r.status),
  });
}
