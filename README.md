# VENUS NEXUS — Production Runbook (Phases 1–4)

Enterprise USA-targeted **Ad-Revenue Sharing & Package Earning Platform** built with **3-Tier Polyglot Persistence** (Neon PostgreSQL + Self-hosted MongoDB + Self-hosted Redis/BullMQ), atomic USD withdrawal locks, hardened security headers, CI/CD, encrypted backups, and k6 load testing.

> **Workspace Path Note:** Copied cleanly to `D:\venus-nexus-prod` because drive `C:` reached `0 GB` free. Drive `D:` has `232.1 GB` free.

---

## 1. Local Development

```bash
docker compose up -d
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm install
npm run build:shared
npm run db:generate
npm run db:migrate
npm run db:seed
```

Run in separate terminals:
```bash
npm run dev:api     # Express API on :4000 (/health, /health/ready, /metrics)
npm run worker      # BullMQ workers (commissionQueue, expiryQueue, payoutQueue, notificationQueue)
npm run dev:web     # Next.js 14 Neo-Bank UI on :3000
```

## 2. Testing Suite

```bash
# Backend unit tests (Jest — commission rounding, atomic withdrawal Lua+PG rollback, referral bonus)
cd apps/api && npm test
npm run test:coverage

# Backend integration + concurrency test (requires test Postgres, Mongo, Redis)
RUN_INTEGRATION_TESTS=true npm run test:integration

# Frontend component tests (Vitest + RTL)
cd apps/web && npx vitest run

# End-to-End tests (Playwright)
cd e2e && npx playwright test
```

Target: **≥80% coverage** on financial math and service paths.

## 3. OWASP Top 10 Security Checklist

- **A01 Broken Access Control:** `requireAuth` + `requireRole('ADMIN','SUPER_ADMIN')` + optional `ADMIN_IP_ALLOWLIST`; Next.js `middleware.ts` cookie gate.
- **A02 Cryptographic Failures:** bcrypt cost `12`, HTTP-only + `Secure` + `SameSite` cookies, SSL enforced on Neon (`sslmode=require`), encrypted backups (`age`).
- **A03 Injection:** Parameterized Prisma queries (zero string-interpolated SQL), custom `mongoSanitize` stripping `$`/`.` operator keys, strict Zod validation on all routes.
- **A04 Insecure Design:** Atomic Redis Lua + PostgreSQL `SELECT ... FOR UPDATE` locks, DB-level `CHECK` constraints (`>= 0` balances, `>= 2000.00` withdrawal).
- **A05 Security Misconfiguration:** `helmet` (CSP, HSTS, `noSniff`), `x-powered-by` disabled on Express & Next.js, strict CORS allowlist, env Zod fail-fast boot validation.
- **A06 Vulnerable Components:** Automated `npm audit` recommended in CI; pinned Node 20 LTS.
- **A07 Auth Failures:** Short `15m` access JWT, rotating `7d` refresh token with replay family revocation, auth rate limit (`10/min/IP`), Cloudflare Turnstile on ads & withdrawals.
- **A08 Software/Data Integrity:** Raw-body HMAC verification on Stripe webhooks (`express.raw`), idempotent `eventId` unique index in MongoDB `webhook_payloads`.
- **A09 Logging & Monitoring:** `pino` JSON logs with secret redaction, `X-Request-ID` correlation, immutable `AuditLog` (no update/delete API routes).
- **A10 SSRF / Uploads:** External payout hosts hardcoded (`api.stripe.com`, `api-m.paypal.com`); enforce size/MIME allowlist (and optional ClamAV scan) on KYC document uploads.

## 4. KVM2 VPS Deployment (Ubuntu 22.04, 2GB RAM) + Neon

1. Provision VPS:
   ```bash
   sudo bash deploy/vps-setup.sh
   ```
2. Install MongoDB 7 and apply [deploy/mongod.conf](./deploy/mongod.conf) (`bindIp: 127.0.0.1`, `cacheSizeGB: 0.25`, `authorization: enabled`).
3. Update strong `requirepass` in `/etc/redis/venus-override.conf` (from [deploy/redis.conf](./deploy/redis.conf)).
4. Configure [apps/api/.env.production.example](./apps/api/.env.production.example) → `.env.production` and [apps/web/.env.production.example](./apps/web/.env.production.example) → `.env.production`.
5. Configure Nginx ([deploy/nginx.conf](./deploy/nginx.conf)) + Let's Encrypt:
   ```bash
   sudo ln -s /etc/nginx/sites-available/venus-nexus /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d app.venusnexus.com
   ```
6. Deploy zero-downtime via [deploy/deploy.sh](./deploy/deploy.sh) (uses [deploy/ecosystem.config.js](./deploy/ecosystem.config.js) — 2 API cluster workers, 1 BullMQ worker, 1 Next.js process).
7. CI/CD runs automatically via `.github/workflows/backend-ci-deploy.yml` and `.github/workflows/frontend-ci-deploy.yml`.

## 5. Monitoring & Alerting

- **Health:** `GET /health` (PostgreSQL, Redis, MongoDB latency/status) & `GET /health/ready`
- **Metrics:** `GET /metrics` (`prom-client`, bearer-protected in production via `METRICS_BEARER_TOKEN`)
- **Uptime:** Point UptimeRobot / BetterStack (free tier) at `https://app.venusnexus.com/health` every 60s.
- **Recommended Alerts:**
  - `venus_nexus_daily_withdrawal_cap_ratio > 0.8` (daily `$50,000` cap at 80%)
  - `/health` HTTP 503 (Redis / Mongo / Neon down)
  - Webhook failure count spike in MongoDB `webhook_payloads` (`processed: false`)
  - VPS RAM > 85% or disk > 80%
  - Daily backup cron failure (via `BACKUP_WEBHOOK_URL`)

## 6. Encrypted Backup & Recovery

- **Cron (`02:00 UTC` daily):** `0 2 * * * /opt/venus-nexus/scripts/backup.sh >> /var/log/venus-nexus/backup.log 2>&1`
- Backs up Neon PostgreSQL (`pg_dump`), MongoDB (`mongodump`), and Redis (`dump.rdb` + `appendonly.aof`).
- Optional `age` encryption via `BACKUP_AGE_RECIPIENT`, off-site sync via `rclone` (`RCLONE_REMOTE`), retains **7 daily + 4 weekly**.
- **Restore:** `bash scripts/restore.sh /path/to/venus-YYYYMMDDTHHMMSSZ.tar.gz.age`
- **Targets:** RTO **≤ 30 min**, RPO **≤ 24 hours** (lower with Neon Point-In-Time Restore). Test monthly against staging.

## 7. Load Testing (k6 — 10k–20k Users)

```bash
k6 run -e BASE_URL=https://staging.venusnexus.com/api/v1 load-tests/01-read-heavy.js
k6 run -e BASE_URL=https://staging.venusnexus.com/api/v1 -e TEST_USER_JWT=... -e TEST_AD_ID=... load-tests/02-ad-completions.js
k6 run -e BASE_URL=https://staging.venusnexus.com/api/v1 -e TEST_VERIFIED_JWT=... load-tests/03-withdrawal-concurrency.js
k6 run -e BASE_URL=https://staging.venusnexus.com/api/v1 load-tests/04-webhook-burst.js
```

**Thresholds:** `p95 < 500ms`, `error < 1%`, and `approved_withdrawals <= 25` (`25 × $2,000 = $50,000`).  
**Scaling Path:** Upgrade KVM2 (2GB) → **4GB/8GB VPS** + **Neon Launch** + **Redis Cloud** if `p95` exceeds 500ms under sustained peak concurrency.

## 8. Go-Live Checklist

- [ ] Production secrets set (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `METRICS_BEARER_TOKEN`); Stripe live keys + webhook endpoint verified
- [ ] KYC provider (Stripe Identity) & Cloudflare Turnstile live keys configured (`TURNSTILE_BYPASS_DEV=false`)
- [ ] 5 packages seeded (`Basic $199`, `Silver $500`, `Gold $1,000`, `Platinum $2,500`, `Premium $5,000`), commission `20%`, min `$2,000`, daily cap `$50,000`
- [ ] `SUPER_ADMIN` password rotated + `ADMIN_IP_ALLOWLIST` configured (2FA recommended)
- [ ] Encrypted backup cron running (`02:00 UTC`) + staging restore tested
- [ ] Uptime monitor + Prometheus/Sentry alerts active
- [ ] Legal pages published (Terms, Privacy, Compliance, Refund policy)
- [ ] k6 load tests passed (withdrawal cap race never exceeded) & OWASP checklist reviewed
- [ ] Payment provider underwriting/compliance reviewed for revenue-sharing disclosure
- [ ] Support email & incident response runbook live
