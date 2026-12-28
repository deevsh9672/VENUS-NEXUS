import http from "k6/http";
import { check } from "k6";

// Scenario 2: Write-heavy ad completion burst (2,000 completions/min -> commissionQueue)
export const options = {
  scenarios: {
    ad_completions: {
      executor: "constant-arrival-rate",
      rate: 2000,
      timeUnit: "1m",
      duration: "3m",
      preAllocatedVUs: 100,
      maxVUs: 300,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:4000/api/v1";
const TOKEN = __ENV.TEST_USER_JWT || "";
const AD_ID = __ENV.TEST_AD_ID || "";

export default function () {
  const payload = JSON.stringify({
    deviceFingerprint: `fp-k6-${__VU}`,
    turnstileToken: "dev-turnstile-token",
    viewDurationSeconds: 20,
  });
  const res = http.post(`${BASE_URL}/ads/${AD_ID}/complete`, payload, {
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
  });
  check(res, { "accepted or limit": (r) => r.status === 202 || r.status === 409 });
}
