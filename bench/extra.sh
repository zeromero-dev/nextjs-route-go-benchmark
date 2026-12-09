#!/usr/bin/env bash
# Follow-up checks on the main run (~25 min), all Go-behind-Node mode:
#   1. long30s  : headline cases at 30s × 3 runs, to show 10s runs weren't too short
#   2. dblat2ms : +2 ms DB round trip (netem), like a managed DB in the same region
#      dblat2ms-pool50: same, with 50 DB connections per side instead of 10
#      (pgx runs one query per connection; postgres.js pipelines up to 100)
#   3. jsonv2   : Go rebuilt with GOEXPERIMENT=jsonv2 (faster encoding/json, no code change)
# Always removes the latency and restores a normal build on exit.
# Run a subset with STEPS, e.g. STEPS=jsonv2 bash bench/extra.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
caffeinate -dimsu -w $$ &

cleanup() {
  node bench/db-latency.mjs 0 >/dev/null 2>&1 || true
  # Turbopack's cache doesn't key the Go binary on the Go environment, so a
  # plain rebuild would reuse the jsonv2 binary. Start from a clean .next.
  if [ -n "${JSONV2_BUILT:-}" ]; then echo "== restoring default build"; rm -rf .next; node_modules/.bin/next build >/dev/null; fi
}
trap cleanup EXIT

latest() { ls -td bench/results/"$1"-2* | head -1; }
SHORT=(--duration 10s --runs 3 --conc 50 --report-conc 1,50)
STEPS="${STEPS:-long30s dblat2ms dblat2ms-pool50 jsonv2}"
step() { [[ " $STEPS " == *" $1 "* ]]; }

if step long30s; then
  echo "== $(date +%T) long runs"
  bash bench/reset-db.sh
  node bench/run.mjs --mode node --duration 30s --runs 3 --conc 50 --only hello,get-item,webhook --tag long30s
fi

if step dblat2ms; then
  echo "== $(date +%T) +2 ms DB latency"
  bash bench/reset-db.sh
  node bench/db-latency.mjs 2
  node bench/run.mjs --mode node "${SHORT[@]}" --only get-item,list,create,update,report --tag dblat2ms
  node bench/db-latency.mjs 0
fi

if step dblat2ms-pool50; then
  echo "== $(date +%T) +2 ms DB latency, 50-connection pools"
  bash bench/reset-db.sh
  node bench/db-latency.mjs 2
  DB_POOL_SIZE=50 node bench/run.mjs --mode node "${SHORT[@]}" --only get-item,list,create,update --tag dblat2ms-pool50
  node bench/db-latency.mjs 0
fi

if step jsonv2; then
  echo "== $(date +%T) GOEXPERIMENT=jsonv2"
  JSONV2_BUILT=1
  # `GOEXPERIMENT=jsonv2 next build` is silently ignored; go through TURBOPACK_GO.
  rm -rf .next # see cleanup(): the cached default binary would be reused otherwise
  TURBOPACK_GO="$ROOT/bench/go-jsonv2.sh" node_modules/.bin/next build >/dev/null
  go version -m .next/server/go-routes-* | grep GOEXPERIMENT=jsonv2
  bash bench/reset-db.sh
  node bench/run.mjs --mode node "${SHORT[@]}" --only webhook,list,create --tag jsonv2
fi

LONG=$(latest node-long30s); LAT=$(latest node-dblat2ms); LAT50=$(latest node-dblat2ms-pool50); JV2=$(latest node-jsonv2)

for d in "$LONG" "$LAT" "$LAT50" "$JV2"; do node bench/summarize.mjs "$d" >/dev/null; done
BASE=$(latest node)
node bench/summarize.mjs "$BASE" "$LONG" "$LAT" "$LAT50" "$JV2" >/dev/null
echo "== $(date +%T) done: $LONG $LAT $LAT50 $JV2 (baseline $BASE)"
