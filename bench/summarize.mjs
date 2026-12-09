#!/usr/bin/env node
// Summarize one or more bench/results/<run> directories into markdown tables
// (medians across runs) and a summary.json for charts.
//
//   node bench/summarize.mjs bench/results/node-2026-12-04T...  [more dirs...]

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, basename } from "node:path";

const dirs = process.argv.slice(2);
if (!dirs.length) {
  console.error("usage: node bench/summarize.mjs <results-dir> [...]");
  process.exit(1);
}

const median = (xs) => {
  const s = xs.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const stdev = (xs) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
const r = (x, d = 2) => (x == null ? null : +x.toFixed(d));
const ms = (sec) => r(sec * 1000, 2);
const fmt = (x) => (x == null ? "" : typeof x === "number" ? x.toLocaleString("en-US", { maximumFractionDigits: 2 }) : x);

const rows = [];
const lifecycles = [];
for (const dir of dirs) {
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  const lines = readFileSync(join(dir, "runs.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const life = lines.find((l) => l.type === "lifecycle") ?? lines.find((l) => l.type === "cold");
  const end = lines.find((l) => l.type === "end");
  lifecycles.push({ mode: meta.label, ...life, endRssMB: end?.rssMB, meta });

  const groups = new Map();
  for (const run of lines.filter((l) => l.type === "run")) {
    const file = existsSync(run.file) ? run.file : join(dir, basename(run.file));
    const o = JSON.parse(readFileSync(file, "utf8"));
    const codes = o.statusCodeDistribution ?? {};
    const total = Object.values(codes).reduce((a, b) => a + b, 0);
    const ok = Object.entries(codes).filter(([c]) => c.startsWith("2")).reduce((a, [, n]) => a + n, 0);
    // oha always reports in-flight requests cut off at the deadline; ignore those.
    const errors = Object.entries(o.errorDistribution ?? {})
      .filter(([e]) => !/deadline/.test(e))
      .reduce((a, [, n]) => a + n, 0);
    const secs = run.secs ?? o.summary.total;
    const serverCpu = run.cpu ? run.cpu.node + run.cpu.goRoutes + run.cpu.switchyard : run.cpuNode + run.cpuGo;
    // Postgres CPU inside the container (docker stats % of one core).
    const pgCpu = run.pgContainer ? (run.pgContainer.cpuPctMean / 100) * secs : null;
    const key = `${meta.label}|${run.scenario}|${run.impl}|${run.conc}`;
    if (!groups.has(key)) groups.set(key, []);
    const lp = o.latencyPercentiles;
    groups.get(key).push({
      rps: o.summary.requestsPerSec,
      // Per-second throughput wobble within a run (coefficient of variation).
      rpsJitter: o.rps?.mean ? o.rps.stddev / o.rps.mean : null,
      p50: lp.p50, p90: lp.p90, p95: lp.p95, p99: lp.p99, p999: lp["p99.9"], max: o.summary.slowest, avg: o.summary.average,
      okRate: total ? ok / total : 0,
      errors,
      total,
      mbPerSec: o.summary.sizePerSec / 1e6,
      cpuPer1k: total ? (serverCpu / total) * 1000 : 0,
      pgCpuPer1k: total && pgCpu != null ? (pgCpu / total) * 1000 : null,
      // Everything the host spent on Postgres: VM + Docker's port forwarder.
      dockerHostPer1k: total && run.cpu ? ((run.cpu.dockerVm + run.cpu.dockerNet) / total) * 1000 : null,
      rpsPerCore: serverCpu ? total / serverCpu : null,
      cores: run.cores,
      peakCores: run.peakCores,
      rssPeak: run.rssPeak ?? { node: run.rssNode, goRoutes: run.rssGo, switchyard: 0 },
      hostCpuMean: run.hostCpuMean,
      hostCpuPeak: run.hostCpuPeak,
      pg: run.pgContainer,
      pgAct: run.pgActivity,
      blksHit: run.pgDb?.blks_hit ?? null,
      tupFetched: run.pgDb?.tup_fetched ?? null,
      blksRead: run.pgDb?.blks_read ?? null,
      deadTup: run.pgTable?.n_dead_tup ?? null,
      throttled: run.thermal ? run.thermal.thermalWarning || (run.thermal.speedLimit != null && run.thermal.speedLimit < 100) : false,
    });
  }

  for (const [key, g] of groups) {
    const [mode, scenario, impl, conc] = key.split("|");
    const m = (f, d = 2) => r(median(g.map(f)), d);
    const mx = (f) => Math.max(...g.map(f).filter((x) => x != null));
    const rpsList = g.map((x) => x.rps);
    const waitTotals = {};
    for (const x of g) for (const [k, v] of Object.entries(x.pgAct?.waitShare ?? {})) waitTotals[k] = (waitTotals[k] ?? 0) + v / g.length;
    const topWait = Object.entries(waitTotals).sort((a, b) => b[1] - a[1])[0];
    rows.push({
      mode, scenario, impl, conc: Number(conc), runs: g.length,
      rps: Math.round(median(rpsList)),
      rpsMin: Math.round(Math.min(...rpsList)),
      rpsMax: Math.round(Math.max(...rpsList)),
      rpsCvPct: r((stdev(rpsList) / mean(rpsList)) * 100, 1),
      // Per-second buckets are too coarse to mean anything below ~1k req/s.
      rpsJitterPct: median(rpsList) >= 1000 ? r(median(g.map((x) => x.rpsJitter)) * 100, 1) : null,
      p50ms: ms(median(g.map((x) => x.p50))),
      p90ms: ms(median(g.map((x) => x.p90))),
      p95ms: ms(median(g.map((x) => x.p95))),
      p99ms: ms(median(g.map((x) => x.p99))),
      p999ms: ms(median(g.map((x) => x.p999))),
      maxms: ms(Math.max(...g.map((x) => x.max))),
      avgms: ms(median(g.map((x) => x.avg))),
      okRate: Math.min(...g.map((x) => x.okRate)),
      errors: g.reduce((a, x) => a + x.errors, 0),
      requests: g.reduce((a, x) => a + x.total, 0),
      mbPerSec: m((x) => x.mbPerSec, 1),
      cpuPer1k: m((x) => x.cpuPer1k, 3),
      pgCpuPer1k: m((x) => x.pgCpuPer1k, 3),
      dockerHostPer1k: m((x) => x.dockerHostPer1k, 3),
      stackPer1k: m((x) => (x.dockerHostPer1k != null ? x.cpuPer1k + x.dockerHostPer1k : null), 3),
      rpsPerCore: Math.round(median(g.map((x) => x.rpsPerCore)) ?? 0),
      coresNode: m((x) => x.cores?.node),
      coresGo: m((x) => x.cores?.goRoutes),
      coresSwitchyard: m((x) => x.cores?.switchyard),
      peakCoresNode: g[0].peakCores ? mx((x) => x.peakCores.node) : null,
      peakCoresGo: g[0].peakCores ? mx((x) => x.peakCores.goRoutes) : null,
      peakCoresSwitchyard: g[0].peakCores ? mx((x) => x.peakCores.switchyard) : null,
      coresOha: m((x) => x.cores?.oha),
      coresDockerVm: m((x) => x.cores?.dockerVm),
      coresDockerNet: m((x) => x.cores?.dockerNet),
      rssNodeMB: mx((x) => x.rssPeak.node),
      rssGoMB: mx((x) => x.rssPeak.goRoutes),
      rssSwitchyardMB: mx((x) => x.rssPeak.switchyard ?? 0),
      hostCpuMeanPct: m((x) => (x.hostCpuMean ?? 0) * 100, 0),
      hostCpuPeakPct: r(mx((x) => (x.hostCpuPeak ?? 0) * 100), 0),
      pgCpuPctMean: m((x) => x.pg?.cpuPctMean, 0),
      pgCpuPctPeak: g[0].pg ? mx((x) => x.pg?.cpuPctPeak) : null,
      pgMemMiBPeak: g[0].pg ? mx((x) => x.pg?.memMiBPeak) : null,
      pgNetMBps: m((x) => (x.pg ? (x.pg.netRxMB + x.pg.netTxMB) / (x.total / x.rps) : null), 1),
      pgBlkWriteMB: m((x) => x.pg?.blkWriteMB, 1),
      pgActiveMean: m((x) => x.pgAct?.activeMean),
      pgActivePeak: g[0].pgAct ? mx((x) => x.pgAct?.activePeak) : null,
      pgConnsPeak: g[0].pgAct ? mx((x) => x.pgAct?.connsPeak) : null,
      pgTopWait: topWait ? `${topWait[0]} ${Math.round(topWait[1] * 100)}%` : null,
      // Postgres flushes its stats counters lazily (up to ~1 s per backend), so
      // per-run deltas are noisy; totals across all runs of a group are not.
      blksHitPerReq: g[0].blksHit != null ? r(g.reduce((a, x) => a + x.blksHit, 0) / g.reduce((a, x) => a + x.total, 0), 1) : null,
      tupFetchedPerReq: g[0].tupFetched != null ? r(g.reduce((a, x) => a + x.tupFetched, 0) / g.reduce((a, x) => a + x.total, 0), 0) : null,
      blksRead: g.reduce((a, x) => a + (x.blksRead ?? 0), 0),
      deadTupMax: g[0].deadTup != null ? mx((x) => x.deadTup) : null,
      throttledRuns: g.filter((x) => x.throttled).length,
    });
  }
}

const order = ["hello", "get-item", "list", "create", "update", "report", "webhook"];
const implOrder = ["ts", "raw", "go"];
rows.sort(
  (a, b) =>
    a.mode.localeCompare(b.mode) ||
    order.indexOf(a.scenario) - order.indexOf(b.scenario) ||
    a.conc - b.conc ||
    implOrder.indexOf(a.impl) - implOrder.indexOf(b.impl),
);

// Speedup of go (and raw) vs the Drizzle TS baseline at the same concurrency.
const baseline = new Map(rows.filter((x) => x.impl === "ts").map((x) => [`${x.mode}|${x.scenario}|${x.conc}`, x]));
for (const x of rows) {
  const b = baseline.get(`${x.mode}|${x.scenario}|${x.conc}`);
  x.vsTs = b ? r(x.rps / b.rps) : null;
  x.p99VsTs = b && x.p99ms ? r(b.p99ms / x.p99ms) : null;
  // Postgres container at ≥85% of its 2-CPU cap means the DB, not the runtime, is the ceiling.
  x.dbBound = x.pgCpuPctMean != null && x.pgCpuPctMean >= 170;
}

function table(title, note, cols) {
  let s = `\n## ${title}\n\n${note ? note + "\n\n" : ""}`;
  s += `| ${cols.map((c) => c[0]).join(" | ")} |\n|${cols.map((c, i) => (i < 4 ? "---" : "---:")).join("|")}|\n`;
  for (const x of rows) s += `| ${cols.map((c) => fmt(c[1](x))).join(" | ")} |\n`;
  return s;
}
const id = [
  ["mode", (x) => x.mode],
  ["scenario", (x) => x.scenario],
  ["impl", (x) => x.impl],
  ["conc", (x) => x.conc],
];

let md = `# Benchmark summary\n\nModes: ${lifecycles.map((l) => `\`${l.mode}\` (${l.meta.duration} × ${l.meta.runs} runs)`).join(", ")}. Medians across runs unless noted.\n`;

md += table("Throughput & latency", "`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.", [
  ...id,
  ["req/s", (x) => x.rps],
  ["vs ts", (x) => (x.vsTs ? `${x.vsTs}×` : "")],
  ["p50 ms", (x) => x.p50ms],
  ["p90 ms", (x) => x.p90ms],
  ["p99 ms", (x) => x.p99ms],
  ["p99.9 ms", (x) => x.p999ms],
  ["max ms", (x) => x.maxms],
  ["p99 gain", (x) => (x.p99VsTs ? `${x.p99VsTs}×` : "")],
  ["run CV %", (x) => x.rpsCvPct],
  ["ok %", (x) => r(x.okRate * 100, 1)],
  ["errors", (x) => x.errors],
  ["DB bound", (x) => (x.dbBound ? "yes" : "")],
]);

md += table("Server CPU, memory & efficiency", "Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.", [
  ...id,
  ["CPU ms/req", (x) => x.cpuPer1k],
  ["+ DB host ms/req", (x) => x.stackPer1k],
  ["req per core-s", (x) => x.rpsPerCore],
  ["node cores", (x) => x.coresNode],
  ["node peak", (x) => x.peakCoresNode],
  ["go cores", (x) => x.coresGo],
  ["go peak", (x) => x.peakCoresGo],
  ["switchyard cores", (x) => x.coresSwitchyard],
  ["RSS node MB", (x) => x.rssNodeMB],
  ["RSS go MB", (x) => x.rssGoMB],
  ["RSS switchyard MB", (x) => x.rssSwitchyardMB],
]);

md += table("Postgres & Docker", "`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).", [
  ...id,
  ["pg % mean", (x) => x.pgCpuPctMean],
  ["pg % peak", (x) => x.pgCpuPctPeak],
  ["pg mem MiB", (x) => x.pgMemMiBPeak],
  ["pg CPU ms/req", (x) => x.pgCpuPer1k],
  ["Docker host ms/req", (x) => x.dockerHostPer1k],
  ["VM cores", (x) => x.coresDockerVm],
  ["port-fwd cores", (x) => x.coresDockerNet],
  ["pg net MB/s", (x) => x.pgNetMBps],
  ["pg disk write MB", (x) => x.pgBlkWriteMB],
  ["active backends", (x) => x.pgActiveMean],
  ["active peak", (x) => x.pgActivePeak],
  ["conns", (x) => x.pgConnsPeak],
  ["top wait", (x) => x.pgTopWait],
  ["buffers hit/req", (x) => x.blksHitPerReq],
  ["rows fetched/req", (x) => x.tupFetchedPerReq],
  ["disk blocks read", (x) => x.blksRead],
]);

md += table("Load generator, host & stability", "`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.", [
  ...id,
  ["oha cores", (x) => x.coresOha],
  ["host % mean", (x) => x.hostCpuMeanPct],
  ["host % peak", (x) => x.hostCpuPeakPct],
  ["req/s min", (x) => x.rpsMin],
  ["req/s max", (x) => x.rpsMax],
  ["jitter %", (x) => x.rpsJitterPct],
  ["MB/s out", (x) => x.mbPerSec],
  ["requests", (x) => x.requests],
  ["throttled", (x) => x.throttledRuns || ""],
]);

// Side-by-side across modes: the comparisons the post is about (e.g. Go in one
// process vs a 10-worker Node cluster) live in different result dirs.
if (new Set(rows.map((x) => x.mode)).size > 1) {
  const pref = ["node:ts", "node:raw", "switchyard:ts", "switchyard:raw", "cluster-w10:ts", "cluster-w10:raw", "node:go", "switchyard:go", "node-gomaxprocs1:go"];
  const rank = (s) => (pref.includes(s) ? pref.indexOf(s) : pref.length);
  const series = [...new Set(rows.map((x) => `${x.mode}:${x.impl}`))]
    .filter((s) => !s.startsWith("node-gomaxprocs1:") || s.endsWith(":go"))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const cells = new Map(rows.map((x) => [`${x.mode}:${x.impl}|${x.scenario}|${x.conc}`, x]));
  const cases = [...new Map(rows.map((x) => [`${x.scenario}|${x.conc}`, x])).values()]
    .sort((a, b) => order.indexOf(a.scenario) - order.indexOf(b.scenario) || a.conc - b.conc);
  for (const [title, f] of [["req/s", (x) => x.rps], ["p99 ms", (x) => x.p99ms], ["server CPU ms/req", (x) => x.cpuPer1k], ["peak server RSS MB", (x) => x.rssNodeMB + x.rssGoMB + x.rssSwitchyardMB]]) {
    md += `\n## Across modes: ${title}\n\n| scenario | conc | ${series.join(" | ")} |\n|---|---:|${series.map(() => "---:").join("|")}|\n`;
    for (const c of cases) {
      md += `| ${c.scenario} | ${c.conc} | ${series.map((s) => fmt(cells.has(`${s}|${c.scenario}|${c.conc}`) ? f(cells.get(`${s}|${c.scenario}|${c.conc}`)) : null)).join(" | ")} |\n`;
    }
  }
}

md += `\n## Server lifecycle\n\n| mode | DB RTT ms | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n`;
for (const l of lifecycles) {
  md += `| ${l.mode} | ${fmt(l.dbRttMs)} | ${fmt(l.readyMs)} | ${fmt(l.firstTsMs)} | ${fmt(l.coldGoMs)} | ${fmt(l.secondGoMs)} | ${fmt(l.idleRssMB?.node)} | ${fmt(l.idleRssMB?.goRoutes)} | ${fmt(l.idleRssMB?.switchyard)} | ${fmt(l.endRssMB?.node)} | ${fmt(l.endRssMB?.goRoutes)} |\n`;
}
const v = lifecycles[0]?.meta.versions;
if (v) md += `\nEnvironment: ${v.cpu}, ${v.cores} cores, ${v.memGB ?? "?"} GB, macOS ${v.macos ?? "?"} · Next ${v.next} · Node ${v.node} · ${v.go} · ${v.oha} · ${v.postgres ?? "Postgres"} · Docker ${v.docker ?? ""} · pg limits ${v.pgContainerLimits ?? ""}\n`;

const outName = dirs.length === 1 ? join(dirs[0], "summary") : join(dirs[0], "..", `combined-${dirs.map((d) => basename(d).replace(/-\d{4}-.*/, "")).join("+")}`);
writeFileSync(`${outName}.md`, md);
writeFileSync(`${outName}.json`, JSON.stringify({ rows, lifecycles }, null, 2));
console.log(md);
console.log(`wrote ${outName}.md / .json`);
