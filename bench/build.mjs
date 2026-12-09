#!/usr/bin/env node
// Build metrics: wall time of `next build` from a clean .next with a cold Go
// build cache (throwaway GOCACHE, the user's cache is untouched), then with a
// warm Go cache, plus the size of what ships.
//
//   node bench/build.mjs   → bench/results/build-<timestamp>.json

import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const next = join(root, "node_modules", ".bin", "next");

const duBytes = (p) => Number(execFileSync("du", ["-sk", p], { encoding: "utf8" }).split("\t")[0]) * 1024;
const mb = (b) => +(b / 1e6).toFixed(1);

function build(label, env) {
  rmSync(join(root, ".next"), { recursive: true, force: true });
  const t = performance.now();
  const res = spawnSync(next, ["build"], { cwd: root, env: { ...process.env, ...env }, encoding: "utf8" });
  const secs = +((performance.now() - t) / 1000).toFixed(1);
  if (res.status !== 0) {
    console.error(res.stdout, res.stderr);
    throw new Error(`${label} build failed`);
  }
  console.log(`${label}: ${secs}s`);
  return secs;
}

const coldCache = mkdtempSync(join(tmpdir(), "gocache-"));
const coldGoCache = build("clean .next, cold Go cache", { GOCACHE: coldCache });
rmSync(coldCache, { recursive: true, force: true });
const warmGoCache = build("clean .next, warm Go cache", {});

const serverDir = join(root, ".next", "server");
const goBin = readdirSync(serverDir).find((f) => f.startsWith("go-routes-"));
const result = {
  builtAt: new Date().toISOString(),
  buildSecs: { cleanColdGoCache: coldGoCache, cleanWarmGoCache: warmGoCache },
  sizesMB: {
    goRoutesBinary: goBin ? mb(statSync(join(serverDir, goBin)).size) : null,
    switchyardBinary: (() => { try { return mb(statSync(join(root, "bin", "switchyard")).size); } catch { return null; } })(),
    dotNext: mb(duBytes(join(root, ".next"))),
    dotNextServer: mb(duBytes(serverDir)),
    nodeModulesNext: mb(duBytes(realpathSync(join(root, "node_modules", "next")))),
  },
  goRouteFiles: execFileSync("find", ["app", "-name", "route.go"], { cwd: root, encoding: "utf8" }).trim().split("\n").length,
};
mkdirSync(join(root, "bench", "results"), { recursive: true });
const out = join(root, "bench", "results", `build-${result.builtAt.replace(/[:.]/g, "-").slice(0, 19)}.json`);
writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
console.log(`wrote ${out}`);
