// Resource sampling while oha runs. Three independent sources, all timestamped
// so each benchmark run can slice out its own window afterwards:
//
//   1. `ps` every SAMPLE_MS: cumulative CPU time + RSS per process class
//      (node server, go-routes binary, switchyard, oha, Docker VM, Docker port
//      forwarder). CPU deltas between samples give "cores in use" over time.
//   2. `docker stats` stream (~1 sample/s): Postgres container CPU %, memory,
//      network and block I/O, PIDs.
//   3. A single Postgres connection polling pg_stat_activity every second:
//      active backends and what they're waiting on.
//
// Plus host-wide CPU from os.cpus() and per-run pg_stat_database deltas.

import { execFile, spawn } from "node:child_process";
import { cpus } from "node:os";
import { promisify } from "node:util";
import postgres from "postgres";

const execFileP = promisify(execFile);
const SAMPLE_MS = 500;
const CONTAINER = "next-go-bench-pg";

// macOS `ps -o time` is [[hh:]mm:]ss.cc
const parseCpu = (t) => t.split(":").reduce((acc, part) => acc * 60 + Number(part), 0);

// Docker sizes look like "83.31MiB", "185MB", "1.2GB", "0B".
const UNITS = { B: 1, kB: 1e3, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3 };
const parseSize = (s) => {
  const m = /^([\d.]+)\s*([A-Za-z]+)$/.exec(s.trim());
  return m ? Number(m[1]) * (UNITS[m[2]] ?? 1) : 0;
};

function hostTimes() {
  let busy = 0, total = 0;
  for (const c of cpus()) {
    const t = c.times;
    busy += t.user + t.nice + t.sys + t.irq;
    total += t.user + t.nice + t.sys + t.irq + t.idle;
  }
  return { busy, total };
}

export const CLASSES = ["node", "goRoutes", "switchyard", "oha", "dockerVm", "dockerNet"];

export class Sampler {
  constructor({ serverPid, databaseUrl }) {
    this.serverPid = serverPid;
    this.ohaPid = null;
    this.proc = []; // {t, host, cls: {cpu, rss}}
    this.docker = []; // {t, cpuPct, memMiB, netRx, netTx, blkRead, blkWrite, pids}
    this.pg = []; // {t, active, total, waits}
    this.sql = postgres(databaseUrl, { max: 1, idle_timeout: 0 });
  }

  async start() {
    this.dockerProc = spawn("docker", ["stats", "--format", "{{json .}}", CONTAINER], { stdio: ["ignore", "pipe", "ignore"] });
    let buf = "";
    this.dockerProc.stdout.on("data", (d) => {
      // The stream redraws a TTY-style screen; strip ANSI codes, keep JSON lines.
      buf += d.toString().replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const l of lines) {
        if (!l.trim().startsWith("{")) continue;
        try {
          const o = JSON.parse(l);
          const [rx, tx] = o.NetIO.split("/").map(parseSize);
          const [br, bw] = o.BlockIO.split("/").map(parseSize);
          this.docker.push({
            t: Date.now(),
            cpuPct: parseFloat(o.CPUPerc),
            memMiB: parseSize(o.MemUsage.split("/")[0]) / 1024 ** 2,
            netRx: rx, netTx: tx, blkRead: br, blkWrite: bw,
            pids: Number(o.PIDs),
          });
        } catch {}
      }
    });

    this.prevHost = hostTimes();
    this.procTimer = setInterval(() => this.sampleProcs().catch(() => {}), SAMPLE_MS);
    this.pgTimer = setInterval(() => this.samplePg().catch(() => {}), 1000);
    await this.sampleProcs();
  }

  async stop() {
    clearInterval(this.procTimer);
    clearInterval(this.pgTimer);
    this.dockerProc?.kill();
    await this.sql.end({ timeout: 1 });
  }

  // One `ps` over every process; classify by pid ancestry and command name.
  async sampleProcs() {
    const { stdout } = await execFileP("ps", ["-axo", "pid=,ppid=,time=,rss=,comm="], { maxBuffer: 16 << 20 });
    const rows = stdout.trim().split("\n").map((line) => {
      const [pid, ppid, time, rss, ...comm] = line.trim().split(/\s+/);
      return { pid: Number(pid), ppid: Number(ppid), cpu: parseCpu(time), rss: Number(rss) / 1024, comm: comm.join(" ") };
    });
    const children = new Map();
    for (const r of rows) {
      if (!children.has(r.ppid)) children.set(r.ppid, []);
      children.get(r.ppid).push(r.pid);
    }
    const tree = new Set();
    const walk = (pid) => {
      tree.add(pid);
      for (const k of children.get(pid) ?? []) walk(k);
    };
    walk(this.serverPid);

    const cls = Object.fromEntries(CLASSES.map((c) => [c, { cpu: 0, rss: 0 }]));
    for (const r of rows) {
      let c = null;
      if (tree.has(r.pid)) c = /go-routes/.test(r.comm) ? "goRoutes" : /switchyard/.test(r.comm) ? "switchyard" : "node";
      else if (r.pid === this.ohaPid) c = "oha";
      else if (/Virtualization\.VirtualMachine/.test(r.comm)) c = "dockerVm";
      else if (/com\.docker\.backend/.test(r.comm)) c = "dockerNet";
      if (!c) continue;
      cls[c].cpu += r.cpu;
      cls[c].rss += r.rss;
    }
    const h = hostTimes();
    const host = (h.busy - this.prevHost.busy) / Math.max(1, h.total - this.prevHost.total);
    this.prevHost = h;
    const s = { t: Date.now(), host, cls };
    this.proc.push(s);
    return s;
  }

  async samplePg() {
    const [row] = await this.sql`
      WITH a AS (
        SELECT state, CASE WHEN state = 'active' THEN coalesce(wait_event_type || ':' || wait_event, 'CPU') END AS w
        FROM pg_stat_activity
        WHERE backend_type = 'client backend' AND datname = 'bench' AND pid <> pg_backend_pid()
      )
      SELECT
        (SELECT count(*) FILTER (WHERE state = 'active') FROM a)::int AS active,
        (SELECT count(*) FROM a)::int AS total,
        (SELECT coalesce(json_object_agg(w, n), '{}') FROM (SELECT w, count(*) AS n FROM a WHERE w IS NOT NULL GROUP BY w) g) AS waits`;
    this.pg.push({ t: Date.now(), ...row });
  }

  async pgStats() {
    const [db] = await this.sql`
      SELECT xact_commit, xact_rollback, tup_returned, tup_fetched, tup_inserted, tup_updated, tup_deleted,
             blks_read, blks_hit, temp_bytes, deadlocks
      FROM pg_stat_database WHERE datname = 'bench'`;
    const [tbl] = await this.sql`
      SELECT n_live_tup, n_dead_tup, autovacuum_count, autoanalyze_count, pg_total_relation_size('items') AS bytes
      FROM pg_stat_user_tables WHERE relname = 'items'`;
    const n = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v)]));
    return { db: n(db), table: n(tbl) };
  }

  // Summarize everything recorded in [t0, t1]. `snapA`/`snapB` are ps samples
  // taken exactly at the run boundaries so CPU totals aren't off by a tick.
  window(t0, t1, snapA, snapB) {
    const secs = (t1 - t0) / 1000;
    const proc = [snapA, ...this.proc.filter((s) => s.t > snapA.t && s.t < snapB.t), snapB];
    const out = { secs, cpu: {}, cores: {}, peakCores: {}, rssPeak: {}, rssEnd: {} };
    for (const c of CLASSES) {
      // oha starts and exits inside the window, so its total is the last value
      // sampled while it ran (undercounts by at most one sample interval).
      out.cpu[c] = c === "oha"
        ? +Math.max(...proc.map((s) => s.cls.oha.cpu)).toFixed(2)
        : +(snapB.cls[c].cpu - snapA.cls[c].cpu).toFixed(2);
      out.cores[c] = +(out.cpu[c] / secs).toFixed(3);
      let peak = 0;
      for (let i = 1; i < proc.length; i++) {
        const dt = (proc[i].t - proc[i - 1].t) / 1000;
        if (dt >= 0.3) peak = Math.max(peak, (proc[i].cls[c].cpu - proc[i - 1].cls[c].cpu) / dt);
      }
      out.peakCores[c] = +peak.toFixed(2);
      out.rssPeak[c] = Math.round(Math.max(...proc.map((s) => s.cls[c].rss)));
      out.rssEnd[c] = Math.round(snapB.cls[c].rss);
    }
    const hosts = proc.slice(1).map((s) => s.host);
    out.hostCpuMean = +(hosts.reduce((a, b) => a + b, 0) / Math.max(1, hosts.length)).toFixed(3);
    out.hostCpuPeak = +Math.max(0, ...hosts).toFixed(3);

    // Skip the first docker sample in the window: it averages over the
    // interval before the run started.
    const d = this.docker.filter((s) => s.t >= t0 && s.t <= t1 + 500).slice(1);
    const dPrev = this.docker.filter((s) => s.t < t0).at(-1) ?? d[0];
    const dLast = d.at(-1);
    if (d.length && dPrev && dLast) {
      out.pgContainer = {
        cpuPctMean: +(d.reduce((a, s) => a + s.cpuPct, 0) / d.length).toFixed(1),
        cpuPctPeak: +Math.max(...d.map((s) => s.cpuPct)).toFixed(1),
        memMiBPeak: Math.round(Math.max(...d.map((s) => s.memMiB))),
        netRxMB: +((dLast.netRx - dPrev.netRx) / 1e6).toFixed(1),
        netTxMB: +((dLast.netTx - dPrev.netTx) / 1e6).toFixed(1),
        blkReadMB: +((dLast.blkRead - dPrev.blkRead) / 1e6).toFixed(1),
        blkWriteMB: +((dLast.blkWrite - dPrev.blkWrite) / 1e6).toFixed(1),
        pidsPeak: Math.max(...d.map((s) => s.pids)),
        samples: d.length,
      };
    }

    const p = this.pg.filter((s) => s.t >= t0 && s.t <= t1);
    if (p.length) {
      const waits = {};
      for (const s of p) for (const [k, v] of Object.entries(s.waits)) waits[k] = (waits[k] ?? 0) + v;
      const totalWaits = Object.values(waits).reduce((a, b) => a + b, 0) || 1;
      out.pgActivity = {
        activeMean: +(p.reduce((a, s) => a + s.active, 0) / p.length).toFixed(2),
        activePeak: Math.max(...p.map((s) => s.active)),
        connsPeak: Math.max(...p.map((s) => s.total)),
        // Share of sampled active backends per wait state ("CPU" = running).
        waitShare: Object.fromEntries(
          Object.entries(waits).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / totalWaits).toFixed(3)]),
        ),
      };
    }
    return out;
  }

  // Time series for one window, for spike charts.
  series(t0, t1) {
    const inWin = (s) => s.t >= t0 - SAMPLE_MS && s.t <= t1 + SAMPLE_MS;
    const proc = this.proc.filter(inWin);
    const cores = [];
    for (let i = 1; i < proc.length; i++) {
      const dt = (proc[i].t - proc[i - 1].t) / 1000;
      const row = { t: proc[i].t - t0, host: +proc[i].host.toFixed(3) };
      for (const c of CLASSES) {
        row[`${c}Cores`] = +((proc[i].cls[c].cpu - proc[i - 1].cls[c].cpu) / dt).toFixed(2);
        row[`${c}RssMB`] = Math.round(proc[i].cls[c].rss);
      }
      cores.push(row);
    }
    return {
      proc: cores,
      docker: this.docker.filter(inWin).map(({ t, ...r }) => ({ t: t - t0, cpuPct: r.cpuPct, memMiB: Math.round(r.memMiB), pids: r.pids })),
      pg: this.pg.filter(inWin).map(({ t, ...r }) => ({ t: t - t0, ...r })),
    };
  }

  // Drop samples older than `t` so multi-hour runs don't grow memory.
  trim(t) {
    this.proc = this.proc.filter((s) => s.t >= t);
    this.docker = this.docker.filter((s) => s.t >= t);
    this.pg = this.pg.filter((s) => s.t >= t);
  }
}

export async function thermal() {
  try {
    const { stdout } = await execFileP("pmset", ["-g", "therm"]);
    const limit = /CPU_Speed_Limit\s*=\s*(\d+)/.exec(stdout);
    const warn = /No thermal warning level has been recorded/.test(stdout);
    return { speedLimit: limit ? Number(limit[1]) : null, thermalWarning: !warn };
  } catch {
    return null;
  }
}
