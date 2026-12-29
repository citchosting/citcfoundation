#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DAY_OF_WEEK=$(date +"%u")

mkdir -p "${BACKUP_DIR}/daily" "${BACKUP_DIR}/weekly"

if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi

DB_USER="${POSTGRES_USER:-citc_foundation}"
DB_NAME="${POSTGRES_DB:-citc_foundation}"
DB_DUMP="${BACKUP_DIR}/daily/citcf_db_${TIMESTAMP}.dump"
UPLOADS_TAR="${BACKUP_DIR}/daily/citcf_uploads_${TIMESTAMP}.tar.gz"

echo "Backing up PostgreSQL to ${DB_DUMP}..."
docker compose -f compose.yaml -f compose.prod.yaml exec -T db pg_dump -U "${DB_USER}" -d "${DB_NAME}" -Fc > "${DB_DUMP}"

if [ ! -s "${DB_DUMP}" ]; then
  echo "ERROR: Database dump is empty!"
  exit 1
fi

echo "Backing up uploads volume to ${UPLOADS_TAR}..."
docker compose -f compose.yaml -f compose.prod.yaml exec -T app tar -czf - -C /app/uploads . > "${UPLOADS_TAR}" 2>/dev/null || true

if [ "${DAY_OF_WEEK}" -eq 7 ]; then
  cp "${DB_DUMP}" "${BACKUP_DIR}/weekly/"
  [ -s "${UPLOADS_TAR}" ] && cp "${UPLOADS_TAR}" "${BACKUP_DIR}/weekly/"
fi

# Retention: keep 7 daily and 4 weekly
find "${BACKUP_DIR}/daily" -name "citcf_*" -mtime +7 -delete || true
find "${BACKUP_DIR}/weekly" -name "citcf_*" -mtime +28 -delete || true

echo "Backup complete: ${DB_DUMP}"
