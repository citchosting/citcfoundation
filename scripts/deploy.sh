#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILES="-f compose.yaml -f compose.prod.yaml"

if [ ! -f .env ]; then
  echo "ERROR: .env file is missing."
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "ERROR: Working tree has uncommitted changes. Commit or stash before deploying."
  exit 1
fi

set -a
. ./.env
set +a

GIT_SHA=$(git rev-parse --short HEAD)
PREV_IMAGE=$(docker compose $COMPOSE_FILES images -q app 2>/dev/null || true)

echo "=== 1. Running pre-deploy backup ==="
./scripts/backup.sh

echo "=== 2. Building image citc-foundation-app:${GIT_SHA} ==="
IMAGE_TAG="${GIT_SHA}" docker compose $COMPOSE_FILES build app

echo "=== 3. Running Prisma migrate deploy (one-off) ==="
IMAGE_TAG="${GIT_SHA}" docker compose $COMPOSE_FILES run --rm --no-deps app npx prisma migrate deploy

echo "=== 4. Starting updated app container ==="
IMAGE_TAG="${GIT_SHA}" docker compose $COMPOSE_FILES up -d app

echo "=== 5. Checking health endpoint ==="
HEALTH_URL="http://127.0.0.1:${APP_PORT:-4100}/api/v1/health"
HEALTHY=false
for i in $(seq 1 15); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    HEALTHY=true
    break
  fi
  sleep 2
done

if [ "$HEALTHY" = "false" ]; then
  echo "ERROR: New container failed health check! Rolling back..."
  if [ -n "$PREV_IMAGE" ]; then
    docker tag "$PREV_IMAGE" "citc-foundation-app:rollback"
    IMAGE_TAG="rollback" docker compose $COMPOSE_FILES up -d app
  fi
  exit 1
fi

echo "Deploy succeeded (${GIT_SHA})."
