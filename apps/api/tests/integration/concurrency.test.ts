import request from "supertest";
import { createApp } from "../../src/app";

/**
 * Integration test suite (requires running test Postgres + Mongo + Redis via TEST_* env vars).
 * Run with: npm run test:integration
 */
const runIntegration = Boolean(process.env.RUN_INTEGRATION_TESTS === "true");

(runIntegration ? describe : describe.skip)("VENUS NEXUS Integration & Concurrency Tests", () => {
  const app = createApp();

  test("GET /health reports all 3 databases healthy", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.checks.postgres.status).toBe("up");
    expect(res.body.checks.redis.status).toBe("up");
    expect(res.body.checks.mongodb.status).toBe("up");
  });

  test("Stripe webhook rejects invalid signature", async () => {
    const res = await request(app)
      .post("/api/v1/webhooks/stripe")
      .set("Content-Type", "application/json")
      .set("Stripe-Signature", "t=123,v1=invalid")
      .send(JSON.stringify({ id: "evt_invalid_sig", type: "payment_intent.succeeded" }));
    expect(res.status).toBe(400);
  });

  test("Concurrency: 100 parallel $2,000 withdrawal requests never exceed $50,000 global daily cap", async () => {
    const token = process.env.TEST_VERIFIED_USER_JWT || "";
    const reqs = Array.from({ length: 100 }, () =>
      request(app)
        .post("/api/v1/withdrawals/request")
        .set("Authorization", `Bearer ${token}`)
        .send({
          amountUSD: 2000,
          method: "PAYPAL",
          payoutDetails: { email: "loadtest@example.com" },
          deviceFingerprint: "fp-concurrency-test",
          turnstileToken: "dev-turnstile-ok",
        })
    );
    const results = await Promise.all(reqs);
    const succeeded = results.filter((r) => r.status === 201);
    // Max 25 x $2,000 = $50,000
    expect(succeeded.length).toBeLessThanOrEqual(25);
  });
});
