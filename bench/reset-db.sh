#!/usr/bin/env bash
# Recreate Postgres with a fresh 100k-row seed and wait until it's really ready.
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== $(date +%T) resetting Postgres (fresh 100k-row seed)"
docker compose down -v >/dev/null 2>&1
docker compose up -d >/dev/null 2>&1
# The init script runs on a socket-only temp server; TCP readiness plus the
# full row count means the final server is up and seeded.
for _ in $(seq 1 120); do
  if docker exec next-go-bench-pg pg_isready -h 127.0.0.1 -U bench >/dev/null 2>&1 &&
    [ "$(docker exec next-go-bench-pg psql -h 127.0.0.1 -U bench -tAc 'select count(*) from items' 2>/dev/null)" = "100000" ]; then
    sleep 3 # let post-init checkpoint settle
    exit 0
  fi
  sleep 1
done
echo "Postgres did not come up" >&2
exit 1
