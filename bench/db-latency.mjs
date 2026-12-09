#!/usr/bin/env node
// Simulate a database across the network: add a fixed delay to everything the
// Postgres container sends (Linux netem, set from a throwaway sidecar sharing
// the container's network namespace, so Postgres itself is untouched). The
// delay lives in the kernel, so it costs neither runtime any CPU.
//
//   node bench/db-latency.mjs 2    # +2 ms on every round trip
//   node bench/db-latency.mjs 0    # remove
//   node bench/db-latency.mjs      # just measure the current round trip

import { execFileSync } from "node:child_process";
import postgres from "postgres";

const CONTAINER = "next-go-bench-pg";
const ms = process.argv[2];

if (ms !== undefined) {
  const cmd = Number(ms) > 0
    ? `tc qdisc replace dev eth0 root netem delay ${Number(ms)}ms`
    : "tc qdisc del dev eth0 root 2>/dev/null || true";
  execFileSync("docker", [
    "run", "--rm", "--net", `container:${CONTAINER}`, "--cap-add", "NET_ADMIN", "alpine:3.20",
    "sh", "-c", `apk add -q iproute2-tc >/dev/null && ${cmd}`,
  ], { stdio: "inherit" });
}

const sql = postgres(process.env.DATABASE_URL ?? "postgres://bench:bench@localhost:5433/bench", { max: 1 });
await sql`select 1`;
const samples = [];
for (let i = 0; i < 50; i++) {
  const t = performance.now();
  await sql`select 1`;
  samples.push(performance.now() - t);
}
await sql.end();
samples.sort((a, b) => a - b);
console.log(`DB round trip: median ${samples[25].toFixed(2)} ms, p90 ${samples[45].toFixed(2)} ms`);
