#!/usr/bin/env bash
# VENUS NEXUS — Backup Restore Script
# Usage: bash scripts/restore.sh /path/to/venus-20261228T020000Z.tar.gz[.age]
# Target RTO: <= 30 min | Target RPO: <= 24 hours (continuous Neon PITR lowers PG RPO further)
set -euo pipefail

ARCHIVE_PATH="${1:-}"
if [[ -z "${ARCHIVE_PATH}" || ! -f "${ARCHIVE_PATH}" ]]; then
  echo "Usage: $0 <backup-archive.tar.gz[.age]>"
  exit 1
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT

INPUT_TAR="${ARCHIVE_PATH}"
if [[ "${ARCHIVE_PATH}" == *.age ]]; then
  : "${BACKUP_AGE_IDENTITY:?Set BACKUP_AGE_IDENTITY to your age private key file path}"
  age -d -i "${BACKUP_AGE_IDENTITY}" -o "${WORK_DIR}/decrypted.tar.gz" "${ARCHIVE_PATH}"
  INPUT_TAR="${WORK_DIR}/decrypted.tar.gz"
fi

tar -xzf "${INPUT_TAR}" -C "${WORK_DIR}"

echo "==> Restoring PostgreSQL..."
: "${RESTORE_PG_URL:?Set RESTORE_PG_URL (use a staging/fresh DB first!)}"
gunzip -c "${WORK_DIR}/postgres.dump.gz" > "${WORK_DIR}/postgres.dump"
pg_restore --clean --if-exists --no-owner -d "${RESTORE_PG_URL}" "${WORK_DIR}/postgres.dump"

echo "==> Restoring MongoDB..."
: "${RESTORE_MONGO_URI:?Set RESTORE_MONGO_URI}"
mongorestore --uri="${RESTORE_MONGO_URI}" --archive="${WORK_DIR}/mongo.archive.gz" --gzip --drop

echo "Restore completed. Verify Redis snapshot manually at ${WORK_DIR}/redis.tar.gz if needed."
