# Handoff: Next.js 16.5 `route.go` benchmark → LinkedIn post + video

> Read this first, then [`RESEARCH.md`](RESEARCH.md) for the full research (sources, under-the-hood details, others' benchmarks).
> Last updated: 2026-12-04

## Goal

The user wants to write an **informative LinkedIn post** (with an animated visual) about Next.js 16.5's experimental **Go Route Handlers** (`route.go`), plus a **short video** made later with a separate "brag" skill. The post should:

1. Explain what changed and **how it works under the hood**
2. Verify the claims on a **real CRUD app** with our own measurements
3. List **best-case scenarios for `route.go` vs `route.ts`**
4. Include what others have already measured (collected in `RESEARCH.md` §4)

**Our angle:** nobody has published a **DB-backed CRUD** benchmark. All existing tests are hello-world or primes.

## Status

| Phase | State |
|---|---|
| Research (blog posts, docs, community benchmarks, Reddit/X) | ✅ Done → `RESEARCH.md` §1–4 |
| Test app (Postgres + Drizzle + Go, 3 implementations) | ✅ Built, all endpoints verified byte-identical |
| Switchyard Go server binary | ✅ Built from source (`bin/switchyard`), smoke-tested |
| Benchmark tooling (runner + summarizer) | ✅ Extended with full resource sampling (`bench/sampler.mjs`: per-process CPU/RSS, docker stats, pg_stat_activity, host CPU, thermal), build metrics (`bench/build.mjs`), unattended orchestrator (`bench/full.sh`) |
| Demo page for video (`/`) | ✅ Built (renders; not yet clicked through visually) |
| **Full benchmark runs** | ✅ Done 2026-12-04 21:41. 4 modes (node, switchyard, GOMAXPROCS=1, 10-worker cluster), 10s × 3 runs (the user chose this over 30s × 5 as enough for the post). 100% ok, CV ≤11%. Results + findings in `RESEARCH.md` §7–8; raw data in `bench/results/` |
| Follow-up checks (`pnpm bench:extra`) | ✅ Done 22:25: 30 s runs, +2 ms DB latency (pool 10 and 50), `GOEXPERIMENT=jsonv2`. Results in `RESEARCH.md` §7.5–7.6 |
| Charts / visuals | ⏳ Not started |
| LinkedIn post draft | ⏳ Not started |
| Video | ⏳ Later, by the user with a separate skill |
| Git commit | ⏳ Nothing committed. User hasn't asked; don't commit unless asked |

## Key facts (don't re-research these)

- **Two separate Go features in 16.5** (the user was confused about this; the explanation is in `RESEARCH.md` §3):
  1. `experimental.goRoutes: true` (config). `route.go` compiles to a real Go binary. **Node receives requests and proxies them to Go over local HTTP.** The handler logic is pure Go. ✅ Works from npm.
  2. `next start --experimental-new-server` (CLI flag). The Go server "Switchyard" fronts everything, Go routes skip Node, and TS routes get an extra hop. ❌ **The binary is NOT shipped** in `next@16.5.0` or `16.6.0-canary.3` (only `targets.json`; no `@next/switchyard*` npm package). We build it from Vercel's source at tag `v16.5.0` → `bin/switchyard`, used via env var `__NEXT_EXPERIMENTAL_SWITCHYARD_BINARY`.
  3. (`experimental.imgOptSafeMode` is unrelated: image optimization.)
- Production: all `route.go` dirs compile into **one executable** `.next/server/go-routes-<hash>` (~15 MB here), one shared process.
- Vercel claims: 81% less CPU (23.4 s → 4.5 s over 200 requests); 4.3× throughput with Switchyard (5,956 → 25,818 req/s). Independent tests show 2–13×, mostly from Go using all cores (`GOMAXPROCS=1` → only ~1.3–2× per core).

## User preferences / decisions made

- ORM: **Drizzle** (user's choice). Go side uses pgx + plain SQL.
- Project: `~/Work/next-16.5-go` (created by user with create-next-app, pnpm, Next 16.5.0, `cacheComponents: true`, Tailwind 4).
- Benchmark **three modes**: TS baseline · Go behind Node (`goRoutes` only, the "what you get today" headline) · Go behind Switchyard (verifies Vercel's 4.3×).
- Docs live in `docs/` as Markdown. The user wants explanations kept in the docs for the post.
- The project's `AGENTS.md` has Next.js agent rules: read `node_modules/next/dist/docs/` before writing Next code, and run a Next.js **feedback pass** before the final response when real Next.js friction occurs. Two reports were already opened this session (Switchyard missing; `go mod tidy` with `[id]`). Don't re-file them.

## Machine / environment

Apple M5, 10 cores, 16 GB · macOS · Go 1.26.1 · Node 24.21 · pnpm 12 · Docker 29 (Docker Desktop; the user starts it manually) · oha 1.17.0 (brew)

Postgres container `next-go-bench-pg` on **localhost:5433** (user/pass/db = `bench`), capped at 2 CPUs / 2 GB. `.env` has `DATABASE_URL` and `WEBHOOK_SECRET=bench-secret` (Go and TS also fall back to these defaults).

## Code map

```
next.config.ts               experimental.goRoutes: true (+ existing cacheComponents, agentFeedback)
app/api/ts/**/route.ts       Drizzle: hello, items (GET list/POST), items/[id] (GET/PUT/DELETE), report, webhook
app/api/raw/**/route.ts      raw postgres.js SQL control: items, items/[id], report (GET only)
app/api/go/**/route.go       Go (package route): same endpoints as ts
internal/{db,items,report,webhook,httpx}   shared Go code (pgxpool singleton, validation, SQL, aggregation, HMAC)
lib/{schema,db,items,report,webhook,raw}.ts shared TS code (mirrors internal/)
app/page.tsx + app/race.tsx  demo page: browser race with animated bars (for the video)
db/init.sql                  schema + 100k deterministic seed rows
bench/run.mjs                starts `next start` per mode, warm-up, interleaved oha runs, CPU/RSS per process
bench/summarize.mjs          medians → summary.md / summary.json (req/s, vs-ts, p50/p99, CPU s per 1k req, RSS)
scripts/build-switchyard.sh  sparse-clones next.js at the installed version tag, builds bin/switchyard
docker-compose.yml, drizzle.config.ts, go.mod (module `nextgobench`, go 1.25 because pgx needs it)
```

**Fairness rules already implemented** (keep them if you change code): same pool size (`DB_POOL_SIZE`, default 10), same SQL/validation/algorithms in both languages, TS GET handlers call `await connection()` (otherwise Cache Components prerenders them as static), Go JSON normalized to be byte-identical (`json.Marshal`, `createdAt` as UTC ms).

## Commands

```bash
cd ~/Work/next-16.5-go
pnpm db:up            # or db:reset for a fresh seed (update/create benchmarks mutate rows)
go mod download && pnpm build
pnpm start            # demo at http://localhost:3000

pnpm bench                     # mode: node (goRoutes only)
pnpm bench:switchyard          # mode: switchyard (needs bin/switchyard; rebuild with `pnpm switchyard`)
pnpm bench:gomaxprocs1         # control
pnpm bench:summary bench/results/<dir> [<dir>...]
# runner flags: --duration 30s --runs 5 --conc 1,50,200 --only hello,report --port 3000
```

Kill stray servers before benchmarking: `pkill -f next-server; pkill -f "next start"; pkill -f bin/switchyard`.

## Headline results (full tables: `RESEARCH.md` §7)

- **Go behind Node vs Drizzle TS:** 1.8–2.7× req/s in every scenario, including I/O-bound CRUD (2.5×).
- **Drizzle costs 1.2–1.7×.** Raw TS SQL is within 1.1× of Go on the report, and uses less CPU per report than Go.
- **Switchyard:** Drizzle TS → Go hello is 4.0× (Vercel claims 4.3×). But **requests with a body go through Node** (`decide.go`), so POST/PUT Go routes get ~20% *slower*, and TS routes lose 7–23%.
- **Webhook (100 KB JSON):** Go uses 3.8× more CPU per request and has 2× worse p99. On one core Go is 0.58× TS. With `GOEXPERIMENT=jsonv2`: +24% req/s, p99 equal to TS, but still 2.7× the CPU.
- **+2 ms network DB latency:** at pgx's default pool (10) Go drops to 0.5–1.0× TS, because postgres.js pipelines queries and pgx doesn't. **With a 50-connection pool Go is back to 2.2–2.6×.** The post's angle: "size your pool for the network".
- **30 s runs agree with 10 s runs** (1–4%, worst −13%). Absolute numbers drift up to ~18% between sessions; quote ratios.
- **10-worker Node cluster:** 4× the cores and 6× the RAM (3.2 GB), and it still reaches only 44–71% of Go on light routes. It beats Go only on the webhook.
- **Memory:** Node 400–750 MB under load vs Go process 18–51 MB.
- **Docker Desktop overhead:** ~20 ms host CPU per report request vs ~5 ms in Postgres (macOS-only caveat).
- **First Go request after a fresh build:** 434 ms (later restarts 8–27 ms). Build 8.4 s cold / 3.7 s warm, binary 14.9 MB.

## Next steps (in order)

1. ~~**Full benchmark runs.**~~ Done (see above). Rerun with `pnpm bench:full` (~45 min) or `pnpm bench:full --full` (~9 h).
   ```bash
   pnpm db:reset && sleep 5 && pnpm build
   node bench/run.mjs --mode node        --duration 30s --runs 5
   pnpm db:reset && sleep 5
   node bench/run.mjs --mode switchyard  --duration 30s --runs 5
   pnpm db:reset && sleep 5
   node bench/run.mjs --mode node --gomaxprocs 1 --duration 30s --runs 5
   node bench/summarize.mjs bench/results/<node> bench/results/<switchyard> bench/results/<gomaxprocs1>
   ```
   Consider running in the background (`run_in_background`) and summarizing on completion. Pass `--only` to iterate quickly.
2. ~~**Sanity-check the results.**~~ Done: all 100% ok, no DB-bound rows, no throttling. Every row should be `ok` 100%. If the report or list scenarios plateau identically across impls, Postgres (2 CPUs) is the bottleneck. Note it, or raise `cpus` in `docker-compose.yml` and rerun.
3. ~~**Optional extra controls**~~ Done: cluster mode, build metrics, cold start. Original note: Node with multiple processes (e.g. 10 `next start` instances behind a tiny round-robin proxy) to compare against single-process Go fairly. Also measure build time / binary size / cold start after a fresh `next build` (first Go request).
4. ~~**Update `RESEARCH.md`**~~ Done (§7 results, §8 recommendations). Original note: replace §7 smoke numbers with the real results, and finalize §8 "when to use `route.go` vs `route.ts`" from the data.
5. **Charts:** load the `dataviz` skill before making any chart. Candidates: req/s by scenario (ts / raw / go / go+switchyard), p99 latency for the report at c=50, CPU per 1k requests (shows the webhook surprise), memory, the 10-worker cluster vs Go (cores + RAM), and Switchyard GET vs POST. Spike time series per run: `bench/results/<mode>/*_ts.json`.
6. **LinkedIn post:** use the `linkedin-skills:linkedin-post-writer` skill, then `linkedin-skills:linkedin-humanizer`. Suggested story beats:
   - Hook: "Next.js now runs Go. I measured it on a real CRUD app."
   - How it works (Node proxies to a Go binary; Switchyard removes the hop)
   - Our numbers vs Vercel's
   - The surprises: Switchyard binary missing from npm; Switchyard sends POST/PUT through Node; Drizzle cost; Go using more CPU per request on JSON-heavy work; a 10-worker Node cluster still loses on light routes
   - When to use / not use
   - Links to the repo/research in the first comment
7. **Video:** the user will do it with a separate "brag" skill. The demo page `/` and terminal runs of oha are the raw material.

## Open questions for the user

- Publish the repo publicly (link in the post)? If so, commit first. Nothing is committed now, and `.gitignore` excludes `bin/` and `bench/fixtures/`.
- Run the full benchmarks now, or at a time when the machine can stay idle?
- ~~Include the multi-process Node control?~~ Yes, built as `--mode cluster` (`bench/cluster-server.mjs`).
