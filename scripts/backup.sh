#!/usr/bin/env bash
# VENUS NEXUS — Encrypted Daily Backup Script (Cron 02:00 UTC)
# Crontab: 0 2 * * * /opt/venus-nexus/scripts/backup.sh >> /var/log/venus-nexus/backup.log 2>&1
# Retains 7 daily + 4 weekly backups. Encrypts archives with `age` if BACKUP_AGE_RECIPIENT is set.
set -euo pipefail

APP_ENV="/opt/venus-nexus/apps/api/.env.production"
if [[ -f "${APP_ENV}" ]]; then
  set -a && source "${APP_ENV}" && set +a
fi

TS="$(date -u +%Y%m%dT%H%M%SZ)"
DOW="$(date -u +%u)" # 7 = Sunday (weekly retention)
DEST="/var/backups/venus-nexus/daily/${TS}"
mkdir -p "${DEST}"

echo "[${TS}] 1/4 PostgreSQL backup (Neon DIRECT_URL)..."
pg_dump "${DIRECT_URL:-$DATABASE_URL}" --format=custom --no-owner -f "${DEST}/postgres.dump"
gzip -f "${DEST}/postgres.dump"

echo "[${TS}] 2/4 MongoDB backup..."
mongodump --uri="${MONGODB_URI}" --archive="${DEST}/mongo.archive.gz" --gzip

echo "[${TS}] 3/4 Redis RDB + AOF snapshot copy..."
if [[ -d /var/lib/redis ]]; then
  cp /var/lib/redis/dump.rdb "${DEST}/redis-dump.rdb" 2>/dev/null || true
  cp /var/lib/redis/appendonly.aof "${DEST}/redis-appendonly.aof" 2>/dev/null || true
  tar -czf "${DEST}/redis.tar.gz" -C "${DEST}" --ignore-failed-read redis-dump.rdb redis-appendonly.aof 2>/dev/null || true
  rm -f "${DEST}/redis-dump.rdb" "${DEST}/redis-appendonly.aof"
fi

echo "[${TS}] 4/4 Encrypting & uploading..."
tar -czf "/var/backups/venus-nexus/venus-${TS}.tar.gz" -C "${DEST}" .
rm -rf "${DEST}"
ARCHIVE="/var/backups/venus-nexus/venus-${TS}.tar.gz"

if [[ -n "${BACKUP_AGE_RECIPIENT:-}" ]]; then
  age -r "${BACKUP_AGE_RECIPIENT}" -o "${ARCHIVE}.age" "${ARCHIVE}"
  rm -f "${ARCHIVE}"
  ARCHIVE="${ARCHIVE}.age"
fi

if [[ "${DOW}" == "7" ]]; then
  mkdir -p /var/backups/venus-nexus/weekly
  cp "${ARCHIVE}" /var/backups/venus-nexus/weekly/
fi

if [[ -n "${RCLONE_REMOTE:-}" ]]; then
  rclone copy "${ARCHIVE}" "${RCLONE_REMOTE}/daily/"
  if [[ "${DOW}" == "7" ]]; then
    rclone copy "${ARCHIVE}" "${RCLONE_REMOTE}/weekly/"
  fi
fi

# Retention: 7 daily + 28 days weekly
find /var/backups/venus-nexus -maxdepth 1 -name "venus-*" -mtime +7 -delete
find /var/backups/venus-nexus/weekly -maxdepth 1 -name "venus-*" -mtime +28 -delete 2>/dev/null || true

if [[ -n "${BACKUP_WEBHOOK_URL:-}" ]]; then
  curl -fsS -X POST -H "Content-Type: application/json" \
    -d "{\"text\":\"VENUS NEXUS backup succeeded: $(basename "${ARCHIVE}")\"}" \
    "${BACKUP_WEBHOOK_URL}" || true
fi

echo "[${TS}] Backup complete: ${ARCHIVE}"
