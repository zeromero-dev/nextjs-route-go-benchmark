#!/usr/bin/env node
// Benchmark runner: starts `next start` in the requested mode, drives every
// scenario with oha, and records req/s, latency, CPU time and RSS per process.
//
//   node bench/run.mjs --mode node                 # route.go behind the Node server (goRoutes only)
//   node bench/run.mjs --mode switchyard           # route.go behind the Go server (--experimental-new-server)
//   node bench/run.mjs --mode node --gomaxprocs 1  # control: Go limited to one core
//
// Options: --duration 10s  --runs 3  --conc 1,50,200  --only hello,report  --port 3000
//          --report-conc 1,50  --tag <label suffix>  --impls ts,go  (cluster: --workers 10 --pool 1)
// Besides oha output it samples CPU/RSS per process, the Postgres container
// (docker stats), pg_stat_activity and host CPU during every run (bench/sampler.mjs).
// Requires: `pnpm build` first, Postgres up (`docker compose up -d`), oha on PATH.

import { execFileSync, spawn } from "node:child_process";
import { Sampler, thermal } from "./sampler.mjs";
import { createHmac } from "node:crypto";
import { mkdirSync, writeFileSync, appendFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]?.startsWith("--") ? "true" : (all[i + 1] ?? "true")]);
    return acc;
  }, []),
);
const mode = args.mode ?? "node";
const duration = args.duration ?? "10s";
const runs = Number(args.runs ?? 3);
const port = Number(args.port ?? 3000);
// cluster mode: N Next.js workers via node:cluster. The total DB connection
// budget stays equal to the single-process modes (10) unless --pool overrides.
const workers = Number(args.workers ?? 10);
const dbPoolSize = mode === "cluster"
  ? Number(args.pool ?? Math.max(1, Math.round(10 / workers)))
  : Number(process.env.DB_POOL_SIZE) || 10;
const reportConc = (args["report-conc"] ?? "1,10,50").split(",").map(Number);
// Go routes aren't what cluster mode measures (each worker would start its own Go process).
const implFilter = args.impls?.split(",") ?? (mode === "cluster" ? ["ts", "raw"] : null);
const defaultConc = (args.conc ?? "1,50,200").split(",").map(Number);
const only = args.only?.split(",");
const base = `http://127.0.0.1:${port}`;

// --- fixtures -------------------------------------------------------------

const fixtures = join(root, "bench", "fixtures");
mkdirSync(fixtures, { recursive: true });

const itemBody = join(fixtures, "item.json");
writeFileSync(
  itemBody,
  JSON.stringify({ name: "bench-item", description: "created by oha", category: "tools", priceCents: 1999, quantity: 5 }),
);

// ~100 KB webhook payload, deterministic, signed with the shared secret.
const webhookBody = join(fixtures, "webhook.json");
const types = ["charge.succeeded", "charge.refunded", "invoice.paid", "payout.created"];
const events = Array.from({ length: 1200 }, (_, i) => ({
  id: `evt_${String(i).padStart(6, "0")}`,
  type: types[i % types.length],
  amount: (i * 7919) % 100000,
  meta: { customer: `cus_${(i * 31) % 5000}`, currency: "usd" },
}));
const webhookJson = JSON.stringify({ events });
writeFileSync(webhookBody, webhookJson);
const signature =
  "sha256=" + createHmac("sha256", process.env.WEBHOOK_SECRET || "bench-secret").update(webhookJson).digest("hex");

// --- scenarios ------------------------------------------------------------
// `impls` maps label -> URL prefix. `raw` is the no-ORM TS control.

const RANDOM_ID = "[1-9][0-9]{0,4}"; // 1..99999
const scenarios = [
  { name: "hello", impls: ["ts", "go"], path: "/hello" },
  { name: "get-item", impls: ["ts", "raw", "go"], path: `/items/${RANDOM_ID}`, regex: true },
  { name: "list", impls: ["ts", "raw", "go"], path: "/items?q=item-0&category=books&limit=50" },
  { name: "create", impls: ["ts", "go"], path: "/items", method: "POST", body: itemBody },
  { name: "update", impls: ["ts", "go"], path: `/items/${RANDOM_ID}`, regex: true, method: "PUT", body: itemBody },
  { name: "report", impls: ["ts", "raw", "go"], path: "/report", conc: reportConc },
  {
    name: "webhook",
    impls: ["ts", "go"],
    path: "/webhook",
    method: "POST",
    body: webhookBody,
    headers: [`X-Signature: ${signature}`, "Content-Type: application/json"],
  },
].filter((s) => !only || only.includes(s.name))
  .map((s) => ({ ...s, impls: implFilter ? s.impls.filter((i) => implFilter.includes(i)) : s.impls }))
  .filter((s) => s.impls.length);

// --- server lifecycle -----------------------------------------------------

function startServer() {
  const env = { ...process.env, NODE_ENV: "production" };
  if (args.gomaxprocs) env.GOMAXPROCS = args.gomaxprocs;
  if (mode === "cluster") {
    Object.assign(env, { WORKERS: String(workers), DB_POOL_SIZE: String(dbPoolSize), PORT: String(port) });
    const child = spawn(process.execPath, [join(root, "bench", "cluster-server.mjs")], { cwd: root, env, stdio: ["ignore", "pipe", "inherit"] });
    // Resolves once every worker is listening (the primary prints one line).
    child.allReady = new Promise((resolve) => child.stdout.on("data", (d) => /workers on/.test(d) && resolve()));
    return child;
  }
  const nextArgs = ["start", "-p", String(port)];
  if (mode === "switchyard") {
    nextArgs.push("--experimental-new-server");
    if (!env.__NEXT_EXPERIMENTAL_SWITCHYARD_BINARY) {
      const local = join(root, "bin", "switchyard");
      if (!existsSync(local)) throw new Error("Switchyard binary missing. Run scripts/build-switchyard.sh first.");
      env.__NEXT_EXPERIMENTAL_SWITCHYARD_BINARY = local;
    }
  }
  const child = spawn(join(root, "node_modules", ".bin", "next"), nextArgs, { cwd: root, env, stdio: "ignore" });
  return child;
}

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${base}/api/ts/hello`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("server did not start");
}

// --- oha ------------------------------------------------------------------

function oha({ url, regex, method, body, headers = [] }, conc, dur, outFile, onSpawn) {
  const a = ["--no-tui", "--output-format", "json", "-z", dur, "-c", String(conc), "-w"];
  if (outFile) a.push("-o", outFile);
  if (regex) a.push("--rand-regex-url");
  if (method) a.push("-m", method);
  if (body) a.push("-D", body);
  for (const h of headers) a.push("-H", h);
  a.push(url);
  return new Promise((resolve, reject) => {
    const child = spawn("oha", a, { stdio: ["ignore", "ignore", "inherit"] });
    onSpawn?.(child.pid);
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`oha exited ${code}`))));
  });
}

// --- main -----------------------------------------------------------------

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const label = `${mode}${mode === "cluster" ? `-w${workers}` : ""}${args.gomaxprocs ? `-gomaxprocs${args.gomaxprocs}` : ""}${args.tag ? `-${args.tag}` : ""}`;
const outDir = join(root, "bench", "results", `${label}-${stamp}`);
mkdirSync(outDir, { recursive: true });
const summaryFile = join(outDir, "runs.jsonl");

const versions = {
  next: JSON.parse(execFileSync("node", ["-p", "JSON.stringify(require('next/package.json').version)"], { cwd: root, encoding: "utf8" })),
  node: process.version,
  go: execFileSync("go", ["version"], { encoding: "utf8" }).trim(),
  oha: execFileSync("oha", ["--version"], { encoding: "utf8" }).trim(),
  cpu: execFileSync("sysctl", ["-n", "machdep.cpu.brand_string"], { encoding: "utf8" }).trim(),
  cores: Number(execFileSync("sysctl", ["-n", "hw.ncpu"], { encoding: "utf8" })),
  // Build settings of the compiled go-routes binary (shows e.g. GOEXPERIMENT=jsonv2).
  goRoutesBuild: (() => {
    try {
      const dir = join(root, ".next", "server");
      const bin = readdirSync(dir).find((f) => f.startsWith("go-routes-"));
      return execFileSync("go", ["version", "-m", join(dir, bin)], { encoding: "utf8" })
        .split("\n").filter((l) => /GOEXPERIMENT|CGO_ENABLED|-ldflags/.test(l)).map((l) => l.trim()).join("; ") || "default";
    } catch { return null; }
  })(),
  memGB: Math.round(Number(execFileSync("sysctl", ["-n", "hw.memsize"], { encoding: "utf8" })) / 1024 ** 3),
  macos: execFileSync("sw_vers", ["-productVersion"], { encoding: "utf8" }).trim(),
  docker: execFileSync("docker", ["info", "--format", "{{.ServerVersion}} · VM {{.NCPU}} CPUs / {{.MemTotal}} B"], { encoding: "utf8" }).trim(),
  postgres: execFileSync("docker", ["exec", "next-go-bench-pg", "postgres", "--version"], { encoding: "utf8" }).trim(),
  pgContainerLimits: execFileSync("docker", ["inspect", "-f", "{{.HostConfig.NanoCpus}} nanoCPUs, {{.HostConfig.Memory}} B mem", "next-go-bench-pg"], { encoding: "utf8" }).trim(),
};
writeFileSync(join(outDir, "meta.json"), JSON.stringify({ mode, label, duration, runs, conc: defaultConc, reportConc, dbPoolSize, workers: mode === "cluster" ? workers : 1, gomaxprocs: args.gomaxprocs ?? null, versions, startedAt: new Date().toISOString() }, null, 2));
console.log(`→ ${outDir}`);

const databaseUrl = process.env.DATABASE_URL ?? "postgres://bench:bench@localhost:5433/bench";
const record = (o) => appendFileSync(summaryFile, JSON.stringify(o) + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timed = async (url) => {
  const t = performance.now();
  await fetch(url).then((r) => r.text());
  return +(performance.now() - t).toFixed(1);
};

const t0 = performance.now();
const server = startServer();
process.on("exit", () => server.kill("SIGTERM"));
process.on("SIGINT", () => process.exit(130));

const sampler = new Sampler({ serverPid: server.pid, databaseUrl });
await sampler.start();

await waitForServer();
await server.allReady;
const readyMs = Math.round(performance.now() - t0);
// waitForServer already hit /api/ts/hello; time a second TS request as "warm-ish".
const firstTsMs = await timed(`${base}/api/ts/hello`);
// Cold start: the Go process starts lazily on the first Go-route request.
const hasGo = scenarios.some((s) => s.impls.includes("go"));
const coldGoMs = hasGo ? await timed(`${base}/api/go/hello`) : null;
const secondGoMs = hasGo ? await timed(`${base}/api/go/hello`) : null;
await sleep(1500);
const idle = await sampler.sampleProcs();
// Runner → Postgres round trip (shows whether simulated network latency is on).
const rtts = [];
for (let i = 0; i < 20; i++) {
  const t = performance.now();
  await sampler.sql`select 1`;
  rtts.push(performance.now() - t);
}
const dbRttMs = +rtts.sort((x, y) => x - y)[10].toFixed(2);
const lifecycle = {
  type: "lifecycle", readyMs, firstTsMs, coldGoMs, secondGoMs, dbRttMs,
  idleRssMB: Object.fromEntries(Object.entries(idle.cls).map(([k, v]) => [k, Math.round(v.rss)])),
  pgStart: await sampler.pgStats(),
};
console.log(`server ready in ${readyMs} ms, first Go response ${coldGoMs} ms (then ${secondGoMs} ms), DB RTT ${dbRttMs} ms`);
record(lifecycle);

const rssOf = (snap) => Object.fromEntries(Object.entries(snap.cls).map(([k, v]) => [k, Math.round(v.rss)]));
const diff = (a, b) => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - a[k]]));

try {
  for (const s of scenarios) {
    const concs = s.conc ?? defaultConc;
    // Warm up every implementation (JIT, pools, Go process) before measuring.
    for (const impl of s.impls) await oha({ ...s, url: `${base}/api/${impl}${s.path}` }, 10, "3s");

    for (let run = 1; run <= runs; run++) {
      for (const conc of concs) {
        // Interleave implementations so drift affects all of them equally.
        for (const impl of s.impls) {
          const file = join(outDir, `${s.name}_${impl}_c${conc}_r${run}.json`);
          const therm = await thermal();
          const pgBefore = await sampler.pgStats();
          const snapA = await sampler.sampleProcs();
          const tStart = Date.now();
          await oha({ ...s, url: `${base}/api/${impl}${s.path}` }, conc, duration, file, (pid) => (sampler.ohaPid = pid));
          const tEnd = Date.now();
          const snapB = await sampler.sampleProcs();
          sampler.ohaPid = null;
          // Let the docker stats stream deliver the sample covering the run's tail.
          await sleep(1200);
          const pgAfter = await sampler.pgStats();
          const win = sampler.window(tStart, tEnd, snapA, snapB);
          const tsFile = file.replace(/\.json$/, "_ts.json");
          writeFileSync(tsFile, JSON.stringify(sampler.series(tStart, tEnd)));
          sampler.trim(tEnd);
          const rec = {
            type: "run", scenario: s.name, impl, conc, run, file, tsFile,
            // Kept for summarize.mjs compatibility: server-side CPU seconds.
            cpuNode: win.cpu.node,
            cpuGo: +(win.cpu.goRoutes + win.cpu.switchyard).toFixed(2),
            rssNode: win.rssPeak.node,
            rssGo: win.rssPeak.goRoutes + win.rssPeak.switchyard,
            ...win,
            pgDb: diff(pgBefore.db, pgAfter.db),
            pgTable: pgAfter.table,
            thermal: therm,
          };
          record(rec);
          const pgc = win.pgContainer;
          console.log(
            `${s.name.padEnd(9)} ${impl.padEnd(4)} c=${String(conc).padEnd(3)} run ${run}  ` +
              `cores node ${win.cores.node} go ${win.cores.goRoutes} sy ${win.cores.switchyard} oha ${win.cores.oha}  ` +
              `pg ${pgc?.cpuPctMean ?? "?"}% (peak ${pgc?.cpuPctPeak ?? "?"}%)  host ${(win.hostCpuMean * 100).toFixed(0)}%`,
          );
        }
      }
    }
  }
  const end = await sampler.sampleProcs();
  record({ type: "end", rssMB: rssOf(end), pgEnd: await sampler.pgStats() });
} finally {
  await sampler.stop();
  server.kill("SIGTERM");
}
console.log(`done → node bench/summarize.mjs ${outDir}`);
