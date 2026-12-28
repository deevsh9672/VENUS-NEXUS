import http from "k6/http";
import { check, sleep } from "k6";

// Scenario 1: Read-heavy traffic (10,000 virtual users browsing packages & health/dashboard)
// Run: k6 run -e BASE_URL=https://staging.venusnexus.com load-tests/01-read-heavy.js
export const options = {
  stages: [
    { duration: "2m", target: 2000 },
    { duration: "6m", target: 10000 },
    { duration: "2m", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:4000/api/v1";

export default function () {
  const pkgs = http.get(`${BASE_URL}/packages`);
  check(pkgs, { "packages 200": (r) => r.status === 200 });
  sleep(1);
}
