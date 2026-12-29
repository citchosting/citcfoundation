#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path_to_db_dump> [path_to_uploads_tar]"
  exit 1
fi

DB_DUMP="$1"
UPLOADS_TAR="${2:-}"

if [ ! -s "${DB_DUMP}" ]; then
  echo "ERROR: Dump file missing or empty: ${DB_DUMP}"
  exit 1
fi

if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi

DB_USER="${POSTGRES_USER:-citc_foundation}"
DB_NAME="${POSTGRES_DB:-citc_foundation}"

echo "WARNING: This will overwrite database '${DB_NAME}'."
printf "Type 'RESTORE CITC FOUNDATION' to continue: "
read -r CONFIRM
if [ "${CONFIRM}" != "RESTORE CITC FOUNDATION" ]; then
  echo "Restore cancelled."
  exit 1
fi

docker compose -f compose.yaml -f compose.prod.yaml exec -T db psql -U "${DB_USER}" -d postgres -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" >/dev/null

docker compose -f compose.yaml -f compose.prod.yaml exec -T db pg_restore -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists --no-owner --no-privileges < "${DB_DUMP}"

if [ -n "${UPLOADS_TAR}" ] && [ -s "${UPLOADS_TAR}" ]; then
  docker compose -f compose.yaml -f compose.prod.yaml exec -T app tar -xzf - -C /app/uploads < "${UPLOADS_TAR}"
fi

echo "Restore completed successfully."
