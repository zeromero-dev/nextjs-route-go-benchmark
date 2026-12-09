#!/usr/bin/env node
// Multi-process Node control: N Next.js workers sharing one port via
// node:cluster (the primary hands out connections round-robin; requests on a
// keep-alive connection go straight to its worker, no proxy hop). This is the
// "just use all the cores in Node" answer to route.go, like pm2 cluster mode.
//
//   WORKERS=10 DB_POOL_SIZE=1 PORT=3000 NODE_ENV=production node bench/cluster-server.mjs
//
// Uses the documented custom-server API (docs: app/guides/custom-server.md).

import cluster from "node:cluster";
import { availableParallelism } from "node:os";
import { createServer } from "node:http";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import next from "next";

const port = Number(process.env.PORT || 3000);
const workers = Number(process.env.WORKERS) || availableParallelism();

if (cluster.isPrimary) {
  for (let i = 0; i < workers; i++) cluster.fork();
  let ready = 0;
  cluster.on("listening", () => {
    if (++ready === workers) console.log(`> ${workers} workers on http://127.0.0.1:${port}`);
  });
  cluster.on("exit", (w, code) => console.error(`worker ${w.process.pid} exited (${code})`));
  const stop = () => {
    for (const w of Object.values(cluster.workers)) w.kill("SIGTERM");
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
} else {
  const app = next({ dev: false, dir: join(dirname(fileURLToPath(import.meta.url)), ".."), port, hostname: "127.0.0.1" });
  const handle = app.getRequestHandler();
  await app.prepare();
  createServer((req, res) => handle(req, res)).listen(port);
}
