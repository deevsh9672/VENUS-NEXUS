# VENUS NEXUS API (Phase 2 — Core Financial Backend)

Production Express + TypeScript backend implementing clean architecture (`routes → controllers → services → repositories`) with 3-tier polyglot persistence:

- **PostgreSQL** (`DATABASE_URL` Neon pooled, `DIRECT_URL` direct for migrations) via Prisma ORM — ACID ledger & `SELECT ... FOR UPDATE` row locks
- **MongoDB** (`MONGODB_URI`, bind `127.0.0.1`, `--wiredTigerCacheSizeGB 0.25`) via Mongoose — `AdTaskEvent`, `FraudEvent`, `WebhookPayload`, `ActivityLog`
- **Redis** (`REDIS_URL`, bind `127.0.0.1`) via ioredis + BullMQ — atomic Lua daily `$50,000` withdrawal cap, sessions, rate limiting, queues

## Quick Start

```bash
cd apps/api
cp .env.example .env
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

Run API server and BullMQ workers in separate terminals:

```bash
# Terminal 1 — Express API
npm run dev

# Terminal 2 — BullMQ Workers (commissionQueue, expiryQueue, payoutQueue, notificationQueue)
npm run worker
```

Manual UTC daily limit reset utility:

```bash
npm run limits:reset
```

## Stripe Webhook Testing (CLI)

1. Forward local webhooks (raw body verified with `express.raw`):
   ```bash
   stripe listen --forward-to localhost:4000/api/v1/webhooks/stripe
   ```
2. Copy the printed `whsec_...` signing secret into `STRIPE_WEBHOOK_SECRET` in `.env`.
3. Trigger a test event:
   ```bash
   stripe trigger payment_intent.succeeded
   ```
4. Verify:
   - Raw payload is persisted idempotently in MongoDB `webhook_payloads`
   - Transaction status moves `PENDING → COMPLETED`
   - User package activates with `packageStartAt` and `packageExpiresAt`
   - `notificationQueue` generates the PDFKit invoice and dispatches email via AWS SES
   - If user has `referredBy`, a `PENDING` `ReferralBonus` row is created

## Atomic Withdrawal Guarantees

`POST /api/v1/withdrawals/request`:
1. Zod validates `amountUSD >= 2000` (and DB `CHECK ("amountUSD" >= 2000.00)` enforces it too)
2. Verifies `kycStatus === VERIFIED` and `isFlagged === false`
3. Runs `fraudCheck("WITHDRAWAL")` (Cloudflare Turnstile + FingerprintJS + IP mismatch + Redis velocity)
4. Executes `src/redis/lua/reserveWithdrawal.lua` atomically on global (`withdrawal:daily:{YYYY-MM-DD}`) and per-user (`withdrawal:user:{userId}:{YYYY-MM-DD}`) keys
5. Runs PostgreSQL transaction with `SELECT ... FOR UPDATE` on `User` and `SystemLimit (id=1)`:
   - Verifies eligible verified earnings (`AD_COMMISSION` + `REFERRAL_BONUS`) minus prior committed withdrawals
   - Moves `availableUSD → pendingUSD`
   - Increments `SystemLimit.dailyUsedAmount`
   - Inserts `Withdrawal (ADMIN_REVIEW)` + `Transaction (WITHDRAWAL, PENDING)` + `AuditLog`
6. On ANY PostgreSQL error → calls `releaseWithdrawal.lua` to roll back Redis atomically

## API Collection

Import [postman/venus-nexus.collection.json](./postman/venus-nexus.collection.json) into Postman or Thunder Client.

## Daily Backup Cron (KVM2 VPS)

Schedule `../../scripts/backup.sh` via cron (`0 3 * * *`) to run daily `pg_dump` + `mongodump` with external S3 upload and 14-day retention.
