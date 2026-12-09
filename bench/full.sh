#!/usr/bin/env bash
# The whole benchmark, unattended: fresh DB → build metrics → node mode →
# switchyard → GOMAXPROCS=1 control → 10-worker Node cluster → combined
# summary, with a fresh DB before each mode. Keeps the Mac awake meanwhile.
#
#   bash bench/full.sh          # ~45 min: 10s × 3 runs, c=50 (report c=1,50)
#   bash bench/full.sh --full   # ~9 h:    30s × 5 runs, c=1,50,200 (report c=1,10,50)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [ "${1:-}" = "--full" ]; then
  FLAGS=(--duration 30s --runs 5 --conc 1,50,200 --report-conc 1,10,50)
else
  FLAGS=(--duration 10s --runs 3 --conc 50 --report-conc 1,50)
fi

# Prevent idle/display/system sleep for as long as this script runs.
caffeinate -dimsu -w $$ &

reset_db() { bash bench/reset-db.sh; }

latest() { ls -td bench/results/"$1"-2* | head -1; }

echo "== $(date +%T) start, flags: ${FLAGS[*]}"
reset_db
echo "== $(date +%T) build metrics"
node bench/build.mjs

node bench/run.mjs --mode node "${FLAGS[@]}"
NODE_DIR=$(latest node)

reset_db
node bench/run.mjs --mode switchyard "${FLAGS[@]}"
SY_DIR=$(latest switchyard)

reset_db
# Per-core control only needs the scenarios where Go's parallelism matters.
node bench/run.mjs --mode node --gomaxprocs 1 --only hello,get-item,report,webhook "${FLAGS[@]}"
G1_DIR=$(latest node-gomaxprocs1)

reset_db
node bench/run.mjs --mode cluster --workers 10 "${FLAGS[@]}"
CL_DIR=$(latest cluster-w10)

for d in "$NODE_DIR" "$SY_DIR" "$G1_DIR" "$CL_DIR"; do node bench/summarize.mjs "$d" >/dev/null; done
node bench/summarize.mjs "$NODE_DIR" "$SY_DIR" "$G1_DIR" "$CL_DIR" >/dev/null
echo "== $(date +%T) done: $NODE_DIR $SY_DIR $G1_DIR $CL_DIR"
