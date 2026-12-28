#!/usr/bin/env bash
# VENUS NEXUS — Zero-Downtime Production Deploy Script
set -euo pipefail

APP_DIR="/opt/venus-nexus"
cd "${APP_DIR}"

echo "==> Installing workspace dependencies..."
npm ci --omit=dev=false

echo "==> Building shared types..."
npm run build:shared

echo "==> Generating Prisma client & deploying migrations (Neon DIRECT_URL)..."
cd "${APP_DIR}/apps/api"
set -a && source .env.production && set +a
npx prisma generate
npx prisma migrate deploy

echo "==> Building API..."
npm run build

echo "==> Building Web..."
cd "${APP_DIR}/apps/web"
npm run build

echo "==> Reloading PM2 processes (zero downtime for API cluster)..."
cd "${APP_DIR}"
pm2 startOrReload deploy/ecosystem.config.js --update-env
pm2 save

echo "==> Verifying /health endpoint..."
sleep 3
curl -fsS http://127.0.0.1:4000/health
echo ""
echo "Deploy completed cleanly."
