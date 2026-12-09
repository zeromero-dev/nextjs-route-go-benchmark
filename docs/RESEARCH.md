# Next.js 16.5 `route.go` — Research & Benchmark Plan

> Goal: understand what changed in Next.js 16.5 (Go Route Handlers + Go-based `next start`), how it works under the hood, verify the claims on a real CRUD app, and turn the findings into a LinkedIn post + short video.

Research date: 2026-12-04 · Next.js `16.5.0` (released 2026-12-02)

---

## 1. What changed in 16.5

- **`route.go`** (experimental, `experimental.goRoutes: true`) — drop a Go file anywhere in `app/` next to TS routes. Standard `net/http`: `func GET(w http.ResponseWriter, r *http.Request)`. Same method conventions as `route.ts`.
- **Go rewrite of `next start`** (`next start --experimental-new-server`, internal codename **"Switchyard"**) — Go owns the public port, sends Go routes straight to Go, forwards everything else to Node.
- **Framing from Vercel:** "one language, one runtime" is over. Coding agents make a second language cheap (agent-driven deploys on Vercel went 3% → 60% during 2026). Rust is next on the roadmap. Long-term goal: rewrite all of `next start` (routing, static assets, ISR, caching) in Go.
- **Other 16.5 items** (useful side material):
  - Turbopack cold compile ~4.2× faster (183s → 44s on vercel.com), full cold build ~2× faster (325s → 159s)
  - Peak build memory −38% (24.1 GB → 15.0 GB), disk cache −14%
  - `'use cache: remote'` entries now survive redeploys (cache key = function code + transitive deps + env values read)
  - `next build --analyze`, Turbopack disk GC on by default, Request Insights, `<Link prefetch="navigation">`, `next upgrade --ci`, image optimization safe mode

### Minimal example

```ts
// next.config.ts
const nextConfig = { experimental: { goRoutes: true } };
export default nextConfig;
```

```go
// app/api/hello/route.go
package route

import (
  "encoding/json"
  "net/http"
)

func GET(w http.ResponseWriter, r *http.Request) {
  w.Header().Set("Content-Type", "application/json")
  json.NewEncoder(w).Encode(map[string]string{"message": "Hello from Go!"})
}
```

---

## 2. How it works under the hood

### Dev (`next dev`)
- Turbopack shells out to the local Go toolchain (Go 1.24+ on `PATH`, or `TURBOPACK_GO`) and compiles **each route directory separately**.
- Route files are `package route` — **not** `main`. Next.js generates the `main()`, method dispatch, automatic `405` / `OPTIONS` (`Allow` header) / `HEAD`→`GET` fallback, and a `ParamValues(r, name)` helper for catch-all segments.
- Route dirs are compiled from a virtual directory, so `[id]`, `(group)` etc. don't need to be valid Go import paths.
- Turbopack tracks `route.go`, sibling `.go` files, local packages, `go.mod`, and `go:embed` assets. An edit recompiles only that route; Go build cache + Turbopack FS cache reuse unchanged executables.
- Compile errors → HTTP 500 + normal Next.js error overlay. Fix the source and the route recovers without restart.

### Build (`next build`)
- **All** `route.go` directories compile into **one statically linked executable**, CGO disabled, for the build host OS/arch (`.next/server/go-routes-<hash>`, ~8–9 MB).
- No Go needed at runtime. `output: 'standalone'` copies the binary with executable permissions.
- All Go routes must belong to one Go module (or none have a `go.mod`). One compile error fails the whole build.
- Builds do **not** download modules — run `go mod download` first.

### Request path

```
Default (16.5):     client → Node (routing, rewrites, proxy.ts) ──local HTTP──▶ Go process
--experimental-new-server:
                    client → Go server (Switchyard) ─┬─▶ Go handler   (no Node hop)
                                                     └─▶ Node (React, route.ts) ← extra hop, for now
```

- Node ↔ Go is plain HTTP over localhost. Go sees `r.RemoteAddr` as `127.0.0.1:<port>`.
- The Go process starts lazily on the first Go-route request.
- Node selects the handler via the `x-matched-path` header (client-sent values are stripped) and authenticates the request with an internal `x-next-internal-go-token`.
- On adapters/other platforms the binary is a normal HTTP server on `$PORT`, listening on `0.0.0.0`. **It trusts `x-matched-path`** — the platform must strip client-supplied values or a client could invoke any Go route.
- `proxy.ts` and config rewrites run in Node first. Go receives the final rewritten URL + any headers they added.

### Runtime semantics that matter
- **One shared process for all Go routes in production.** A crash, `os.Exit`, `log.Fatal`, or a failing `init()` takes out every Go route. Duplicate global registrations (e.g. `http.DefaultServeMux`, `flag`, Prometheus registry) across routes conflict.
- A handler `panic` only aborts that request's connection.
- Requests run on goroutines across all cores. Shared package-level state needs a mutex (not something TS devs think about).
- Go reads the **real process environment**. `next.config` env inlining does not apply.
- Runtime file reads are **not traced** into `.next`. Use `go:embed` for assets.
- Streaming gotcha: Next.js gzip-compresses and buffers `text/plain` Go streams for browsers sending `Accept-Encoding: gzip`. Fix with `Cache-Control: no-transform`, an uncompressed type like `application/x-ndjson`, or `compress: false`.
- Segment config: only `const MaxDuration = 30` (statically parsed int literal, in seconds; `time.Duration` is a build error).

### Limitations
- Turbopack only (Webpack refused)
- Always dynamic: no ISR, `generateStaticParams`, `output: 'export'`
- No WebSockets, no HTTP trailers
- No CGO, no cross-compilation (build machine must match deploy target)
- No Go workspaces, vendoring, versioned `replace`, or symlinked sources
- No `page.go` / `layout.go`. React, Server Actions, and TS routes stay on Node
- `ctx.waitUntil` is unavailable; no completion guarantee for post-response work
- Adapter contract for native runtimes is not finalized. Vercel/other hosts depend on it

> ⚠️ **The feature changed a lot across canaries.** Early write-ups (canary.40) describe one process per route, `package main`, and no standalone support. Stable 16.5.0 has one shared executable, `package route`, and standalone support. Always state the exact version in published numbers.

---

## 3. Two separate Go features (don't confuse them)

16.5 ships **two independent experimental Go features**. (The third flag in the post, `experimental.imgOptSafeMode`, is sandboxed image optimization and has nothing to do with Go.)

| # | Feature | How to enable | Status on npm |
|---|---|---|---|
| 1 | **`route.go` handlers** | `experimental: { goRoutes: true }` in `next.config.ts` | ✅ Works. Needs only Go 1.24+ at build time |
| 2 | **Go-based `next start` ("Switchyard")** | CLI flag: `next start --experimental-new-server` | ❌ Binary not shipped (see §3.2) |

### 3.1 With only `goRoutes: true`, is it really Go?

**Yes.** With only #1, your `route.go` is compiled into a real native Go binary and **the handler logic runs entirely in Go**: parsing, JSON, DB queries, CPU work. Node never compiles or interprets Go. The only thing that changes between the modes is **who receives the HTTP request first**:

```
#1 only  (goRoutes: true):
  client ──▶ Node server ──(local HTTP)──▶ Go binary runs route.go
             (receives the request,           (all handler work runs
              routes it, forwards it)          in Go)

#1 + #2  (--experimental-new-server):
  client ──▶ Go server (Switchyard) ─┬──▶ Go binary runs route.go   (no Node)
                                     └──▶ Node (pages, route.ts)    (extra hop)
```

- In mode #1, Node acts as a **reverse proxy** in front of Go. Every Go request pays one extra localhost hop through Node, but the work inside the handler is pure Go. That's why independent benchmarks with only the config flag still show 3–13× gains.
- Mode #2 removes that hop for Go routes. Sulat measured ~2.1× more on top (6,400 → 13,800 req/s). Vercel claims 4.3× (5,956 → 25,818 req/s). The trade-off: `route.ts` and pages now pay an extra hop, Go → Node.
- **#2 is an optional speed-up on top of #1, not a requirement for #1.**

**What each benchmark mode answers:**

| Mode | Question it answers |
|---|---|
| `route.ts` | Baseline |
| `route.go`, `goRoutes: true` only | **What you get today with just the config flag** (main result) |
| `route.go` + `--experimental-new-server` | How much the Node hop costs, and whether Vercel's 4.3× holds |
| `route.go`, `GOMAXPROCS=1` | How much of Go's win is per-core efficiency vs using all cores |
| `route.ts` on a 10-worker Node cluster | Whether Node catches up when it can also use all cores (`bench/cluster-server.mjs`) |

### 3.2 Is the Switchyard binary available?

**No, not as a download (checked 2026-12-04).** The blog and docs tell you to use the flag, but:

- `next@16.5.0` (latest) ships only `dist/server/switchyard/targets.json`, with **no `switchyard-darwin-arm64` binary**
- `next@16.6.0-canary.3` (latest canary): same, only `targets.json`
- No separate npm package exists (`@next/switchyard*` → 404)
- **The Go source is public** at tag `v16.5.0`: `packages/next/src/server/switchyard/` (`main.go`, `direct.go`, `routing/`, …)

`dist/server/lib/switchyard-binary.js` looks for:

1. `$__NEXT_EXPERIMENTAL_SWITCHYARD_BINARY` (override), else
2. `dist/server/switchyard/switchyard-{os}-{arch}` (bundled, missing from the published package)

So **just passing the flag fails** with *"This build of Next.js is missing the Switchyard binary…"*. The error message itself says the binary is only bundled when Next.js is built with `NEXT_BUILD_SWITCHYARD=1`. The npm release evidently wasn't built that way. We don't need to write anything. We compile Vercel's existing Go source once (~10 s):

```bash
git clone --depth 1 --branch v16.5.0 --filter=blob:none --sparse https://github.com/vercel/next.js /tmp/nextjs-src
cd /tmp/nextjs-src && git sparse-checkout set packages/next/src/server/switchyard
cd packages/next/src/server/switchyard && go build -o ~/bin/switchyard .

__NEXT_EXPERIMENTAL_SWITCHYARD_BINARY=~/bin/switchyard pnpm next start --experimental-new-server
```

(Sulat hit the same issue in both 16.5.0 and 16.6.0-canary.2.) This is a useful detail for the post: Vercel's headline 4.3× number isn't reproducible from `npm install` alone.

---

## 4. Existing numbers (others' research)

| Source | Setup | Light route (JSON) | CPU-heavy route |
|---|---|---|---|
| **Vercel (official)** | undisclosed | 5,956 → 25,818 req/s with Go server (4.3×), p99 −59%, CPU/req −37% | 200 req: CPU time 23.4 s → 4.5 s (−81%) |
| **Hary Arrahman** | 10-core Apple silicon, 50 conn × 15 s, canary.57 | 3,034 → 9,927 req/s (3.3×); p99 27 → 7.8 ms | primes<100k: 178 → 1,332 req/s (7–13×) |
| **Sulat** | 4 vCPU Xeon VM, autocannon, 16.5.0 | TS 1,700 → Go via Node 6,400 → Go direct 13,800 | sieve<2M: 89 → 444 req/s (5×) |
| **levelupgo** | M2 Pro, canary.40, 50 conc. | 5,448 → 8,985 req/s | primes 8.5 → 90; "report" (20k orders) 10.8 → 70.9 |

### Patterns across sources
- **Most of the gap comes from Go using every core.** With `GOMAXPROCS=1`, Go is only ~1.3–2× faster per core. 10 Node processes still lost to 1 Go process while using ~7× the memory.
- **Memory:** Node ~212 MB vs Go process 9–19 MB (light routes).
- **Cold start:** first Go request after build 0.3–0.9 s vs ~12 ms TS. Later restarts 13–35 ms.
- **Go server gain:** Sulat measured 2.1×, not Vercel's 4.3×.
- **I/O-bound routes** (waiting on DB/APIs): expected gains are small. **Nobody has measured this yet.**

### Community sentiment
- Reddit: no threads indexed yet (release is 2 days old).
- X: announcements only. @rauchg: *"ease the transition into a more performant and predictable world"*. Tim Neutkens teased the prototype on Oct 30. Reply joke: "route.cpp when?"
- daily.dev skeptic: *"I'd bet most of that gap is GC pressure from route.ts, not Go being inherently faster"*, and wants the 4.3× independently verified.
- Robotostudio: doesn't apply to them, because their API routes wait on other APIs, not CPU.
- Hary Arrahman: *"route.go wins on speed, route.ts wins on everything else."*

### Our gap / angle
**No one has published a DB-backed CRUD benchmark.** Every test so far is hello-world or primes. "Does Go still win when the route is mostly waiting on Postgres?" is what most teams actually need to know.

---

## 5. Test app (built in this repo)

**Machine:** Apple M5, 10 cores, 16 GB · Go 1.26.1 · Node 24.21 · pnpm · Docker · oha 1.17.0

### Stack
- Next.js 16.5.0, `experimental.goRoutes: true` (plus the existing `cacheComponents`)
- Postgres 17 in Docker (`docker-compose.yml`, host port **5433**), seeded with 100k `items` rows by `db/init.sql`. Capped at **2 CPUs / 2 GB** so the DB budget stays fixed between runs.
- **TS:** Drizzle ORM (`lib/schema.ts`, `lib/db.ts`) on the `postgres` (postgres.js) driver
- **TS raw control:** the same postgres.js client, plain SQL, no ORM. Separates ORM cost from runtime cost.
- **Go:** `pgx/v5` + `pgxpool`, plain SQL (Go has no Drizzle)
- Demo page at `/` (`app/race.tsx`): browser "race" with animated bars, for the video

### Endpoints (all three implementations return byte-identical JSON, verified)

| Scenario | ts (Drizzle) | raw (TS SQL) | go (pgx) | What it isolates |
|---|---|---|---|---|
| hello | `/api/ts/hello` | | `/api/go/hello` | Node→Go hop / framework overhead |
| get-item | `/api/ts/items/[id]` (GET/PUT/DELETE) | `/api/raw/items/[id]` (GET) | `/api/go/items/[id]` | Single indexed read (I/O-bound) |
| list | `/api/ts/items?q=&category=&limit=` (GET/POST) | `/api/raw/items` (GET) | `/api/go/items` | Filtered list of 50 rows + JSON serialization |
| create / update | POST `/items`, PUT `/items/[id]` | | same | Validation + write |
| report | `/api/ts/report` | `/api/raw/report` | `/api/go/report` | Fetch 20k rows + aggregate (stats, percentiles, top-10) in the handler |
| webhook | `/api/ts/webhook` | | `/api/go/webhook` | HMAC-SHA256 over a ~100 KB raw body + JSON parse + aggregate |

### Fairness decisions
- **Same logic, written twice:** `lib/{items,report,webhook}.ts` ↔ `internal/{items,report,webhook}/*.go`. Same validation rules, same SQL, same algorithms.
- **Same DB pool size:** `DB_POOL_SIZE` (default 10) on both sides.
- **TS routes call `await connection()`.** With Cache Components on, a `GET` handler that touches no request data would be **prerendered at build time** and served as static, which would be unfair to Go (always dynamic).
- **Go responses are made byte-identical:** `json.Marshal` (no trailing newline), and `createdAt` formatted like JS `Date#toJSON` (UTC, ms).
- **Interleaved runs:** each concurrency level runs ts → raw → go back-to-back, so thermal or background drift hits all of them equally. Warm-up (3 s at c=10) before measuring.
- **CPU is measured per process** (`ps` CPU time before/after each run), split into Node vs Go. RSS is sampled after each run.

### Metrics collected (per run, `bench/sampler.mjs`)

Everything is timestamped and sliced per oha run. Raw time series are saved as `<case>_ts.json` for spike charts.

| Group | Metric | Source |
|---|---|---|
| Throughput | req/s (median of the runs; 3 in the published run), min/max across runs, run-to-run CV, per-second jitter, MB/s | oha JSON |
| Latency | p50 / p90 / p95 / p99 / p99.9 / max / mean, p99 gain vs TS | oha JSON |
| Correctness | 2xx rate, non-deadline errors | oha JSON |
| Server CPU | CPU s per process class: **Node**, **go-routes binary**, **Switchyard**; mean cores, peak cores (0.5 s samples); CPU ms per request; requests per core-second | `ps -axo` every 0.5 s, pid tree of the server |
| Server memory | RSS peak per class during run; idle RSS after start; RSS after the whole suite | `ps` |
| Postgres container | CPU % mean/peak (cap 200%), memory peak, network MB/s, disk write MB, PIDs | `docker stats` stream (~1/s) |
| Postgres internals | active backends mean/peak, connections, wait-event share (CPU vs Lock/IO/Client), buffer hits and rows fetched per request, disk blocks read, dead tuples | `pg_stat_activity` every 1 s, `pg_stat_database` / `pg_stat_user_tables` deltas |
| Docker overhead on macOS | host CPU of the Docker VM process and Docker's port forwarder (`com.docker.backend`), per request | `ps` |
| Whole-stack cost | server CPU + Docker host CPU per request | derived |
| Load generator | oha CPU cores (same machine) | `ps` |
| Host | whole-Mac CPU % mean/peak, thermal / CPU-speed-limit warnings per run | `os.cpus()`, `pmset -g therm` |
| Lifecycle | server ready time, first TS response, **first Go response (cold, lazy start)**, second Go response | runner |
| Build | `next build` from clean `.next` with cold Go cache (throwaway `GOCACHE`) and warm cache; go-routes binary, Switchyard binary, `.next` sizes | `bench/build.mjs` |

A row is flagged **DB bound** when the Postgres container averages ≥170% of its 200% CPU cap. At that point the runtime is no longer the bottleneck.

### Benchmark settings (published run)

10 s × 3 runs per case (median), concurrency 50 (report also at 1), 3 s warm-up per implementation, fresh 100k-row DB before each mode. Run-to-run CV is reported per row, so noisy cases are visible. Smoke runs showed 1–2% CV, so longer runs (30 s × 5, `--full`) wouldn't change any conclusion; they only tighten the decimals.

**Cluster control:** `node:cluster` with 10 workers (one per core) via the documented custom-server API. The primary deals out connections, and requests on a keep-alive connection go straight to their worker (no proxy hop). Each worker gets **1 DB connection**, so the total stays 10, the same as Go's single pool. Go routes aren't measured in this mode. With 10 workers the Mac runs at ~98% CPU, so Node, oha and Docker compete for cores. That's the realistic ceiling of "just add processes" on one box.

### Caveats to state in the post
- Load generator, server and Postgres (Docker VM) share one machine.
- Postgres is capped at 2 CPUs, so DB-heavy scenarios may hit the DB ceiling before the runtime's.
- macOS + Docker Desktop. A Linux box would give different absolute numbers; ratios are what matter.
- **Docker Desktop's networking is expensive.** Every DB byte crosses Docker's userspace port forwarder and the VM boundary. In smoke runs the host spent ~17 ms CPU per report request on the VM + forwarder versus ~3–5 ms inside Postgres. That load lands on the same 10 cores the server uses, so DB-heavy scenarios understate both runtimes equally. On Linux (native containers) this overhead mostly disappears.

---

## 6. How to run

```bash
pnpm install
brew install oha                 # load generator
pnpm db:up                       # Postgres 17 + 100k rows (first start seeds)
go mod download                  # next build doesn't download Go modules
pnpm build

pnpm start                       # http://localhost:3000 for the demo page

# --- benchmarks (machine idle; each full run ≈ 25–30 min with defaults) ---
pnpm db:reset && sleep 5         # fresh seed data (update scenario mutates rows)
pnpm bench                       # mode A: route.go behind Node (goRoutes only)

pnpm switchyard                  # once: compile Vercel's Go server → ./bin/switchyard
pnpm bench:switchyard            # mode B: --experimental-new-server

pnpm bench:gomaxprocs1           # control: Go limited to one core

pnpm bench:summary bench/results/<dir> [<dir>...]   # markdown tables + summary.json

node bench/run.mjs --mode cluster --workers 10   # control: 10 Node workers (node:cluster), 1 DB conn each

# or everything unattended: fresh DB before each mode → build metrics → node → switchyard → GOMAXPROCS=1 → cluster → combined summary
pnpm bench:full                  # ~45 min: 10s × 3 runs, c=50 (report c=1,50). Log: bench/results/full-run.log
pnpm bench:full --full           # ~9 h: 30s × 5 runs, c=1,50,200 (report c=1,10,50)
pnpm bench:build                 # build metrics only
```

Runner options: `--duration 10s --runs 3 --conc 1,50,200 --only hello,report`. The published numbers used the defaults (`--duration 10s --runs 3`); §7.6 shows 30 s runs land within 1–4%.

**Outputs** (`bench/results/<mode>-<timestamp>/`): raw oha JSON per run, `runs.jsonl` (CPU/RSS per run), `meta.json` (versions, hardware), `summary.md/json` (medians, req/s, vs-ts ratio, p50/p99, CPU s per 1k requests, RSS, cold start).

### Project layout

```
app/api/go/**/route.go     Go handlers (package route)
app/api/ts/**/route.ts     TS handlers (Drizzle)
app/api/raw/**/route.ts    TS handlers (raw SQL control)
internal/                  shared Go packages (db pool, items, report, webhook, httpx)
lib/                       shared TS modules (schema, db, items, report, webhook, raw)
db/init.sql                schema + 100k seed rows
bench/run.mjs              runner (starts server per mode, drives oha, samples CPU/RSS)
bench/summarize.mjs        medians → markdown/json
scripts/build-switchyard.sh  builds the missing Switchyard binary from Vercel's source
```

### Gotchas we hit while building (post material)
1. **Switchyard binary not shipped** in `next@16.5.0` or `16.6.0-canary.3`. You have to build it from source (§3.2).
2. **`go mod tidy` fails** on route folders like `[id]` (`malformed import path … invalid char '['`). Next.js compiles routes from a virtual dir so the build works, but you add dependencies with `go get <pkg>@<ver>` instead of `tidy`.
3. **`next build` doesn't download Go modules.** Run `go mod download` first, especially in CI.
4. **Cache Components can silently prerender a TS `GET` handler** that doesn't touch the request. Your "API" becomes a static file and benchmarks are meaningless. `route.go` is always dynamic.
5. **Go's `json.Encoder` appends `\n`** and `time.Time` serializes in local TZ with µs. Responses differ from `Response.json()` unless you normalize.
6. pgx needs Go 1.25 (bumped `go.mod`). Next.js only requires 1.24+.
7. **Switchyard sends every request with a body through Node** (16.5.0 `switchyard/routing/decide.go`). POST/PUT/PATCH Go routes take Switchyard → Node → Go and get slower with the flag. The docs don't mention it.
8. **`GOEXPERIMENT` (and other Go env) is silently dropped by `next build`.** Turbopack compiles Go with a fixed environment. Use a `TURBOPACK_GO` wrapper (`bench/go-jsonv2.sh`), and delete `.next` when switching, because the cached binary isn't invalidated.
9. **pgx's default pool (one connection per core) bottlenecks Go against a networked DB.** postgres.js pipelines queries per connection, pgx doesn't.

---

## 7. Results (published run, 2026-12-04)

**Setup:** Apple M5 (10 cores, 16 GB), macOS 26.7 · Next 16.5.0 · Node 24.21 · Go 1.26.1 · Postgres 17.12 in Docker (2 CPUs / 2 GB) · oha 1.17. Each case ran 10 s × 3 runs; the table shows the median. Concurrency was 50; the report also ran at 1. The DB was reset to a fresh 100k-row seed before each mode, and 10 DB connections were available in every mode. **Every request returned 2xx (0 errors).** Run-to-run CV was ≤11% (mostly <5%), there were no thermal warnings, and Postgres never hit its CPU cap. Raw data: `bench/results/`. All tables: `bench/results/combined-node+switchyard+node-gomaxprocs1+cluster-w10.md`.

### 7.1 Throughput (req/s, c=50)

| scenario | TS Drizzle | TS raw SQL | TS, 10-worker cluster | **Go behind Node** | Go + Switchyard | Go, 1 core | Go behind Node ÷ Drizzle |
|---|---:|---:|---:|---:|---:|---:|---:|
| hello | 9,727 | | 16,148 | **23,932** | 38,884 | 21,609 | 2.5× |
| get-item | 6,222 | 7,532 | 7,478 | **15,585** | 17,999 | 13,454 | 2.5× |
| list (50 rows) | 2,996 | 3,721 | 4,124 | **5,800** | 8,199 | | 1.9× |
| create | 4,091 | | 4,687 | **10,174** | 7,981 | | 2.5× |
| update | 3,659 | | 4,333 | **9,781** | 7,690 | | 2.7× |
| report 20k rows, c=1 | 67 | 113 | 81 | **124** | 130 | 114 | 1.9× |
| report 20k rows, c=50 | 88 | 143 | 165 | **191** | 198 | 143 | 2.2× |
| webhook 100 KB | 2,003 | | 3,904 | **3,683** | 3,003 | 1,160 | 1.8× |

### 7.2 p99 latency (ms, c=50)

| scenario | TS Drizzle | TS raw | TS cluster | Go behind Node | Go + Switchyard |
|---|---:|---:|---:|---:|---:|
| hello | 9.1 | | 14.7 | 4.3 | 3.8 |
| get-item | 18.0 | 15.6 | 41.8 | 6.3 | 4.1 |
| list | 28.9 | 24.3 | 68.2 | 18.0 | 10.0 |
| create | 22.2 | | 24.9 | 8.4 | 13.2 |
| update | 32.5 | | 28.2 | 9.4 | 12.6 |
| report | 680 | 504 | 891 | 377 | 297 |
| webhook | **33.7** | | 35.7 | **65.9** | 64.4 |

### 7.3 Cost: server CPU per request and memory

| scenario | CPU ms/req: Drizzle | raw | cluster | Go behind Node | Switchyard | Go 1 core |
|---|---:|---:|---:|---:|---:|---:|
| hello | 0.15 | | 0.49 | 0.08 | 0.13 | 0.08 |
| get-item | 0.24 | 0.20 | 0.84 | 0.17 | 0.21 | 0.15 |
| list | 0.48 | **0.39** | 0.97–1.43 | 0.62 | 0.53 | |
| report c=50 | 13.9 | **8.6** | 13.8–26.0 | 10.1 | 9.8 | 7.2 |
| webhook | **0.60** | | 2.2 | **2.26** | 2.74 | 1.29 |

Memory (RSS):

| | idle | under load |
|---|---:|---:|
| Node server (`next start`) | 120 MB | 400–750 MB |
| Go routes process | 12–13 MB | 18–51 MB |
| Switchyard | 14 MB | 24–110 MB |
| 10-worker Node cluster | 1,163 MB | ~3,200 MB |

### 7.4 Findings

1. **With just `goRoutes: true`, Go handles 1.8–2.7× the requests of Drizzle TS** in every scenario, with 1.6–3.5× better p99 (except the webhook, see 5). On I/O-bound CRUD (get-item, create, update) Go still gets 2.5× on localhost. **With a +2 ms network round trip this holds only if the pgx pool is sized for it** (§7.6): at the default 10 connections Go drops to 0.5–1.0× TS, at 50 it's back to 2.2–2.6×.
2. **A large part of that win is just "no ORM".** Raw SQL in TS is 1.2–1.7× faster than Drizzle. On the report, raw TS reaches 113 req/s against Go's 124 at c=1 (Go only 1.1× ahead), and raw TS uses **less** CPU per report than Go (8.6 vs 10.1 ms). Against raw SQL, Go's lead drops to 1.1–2.1×.
3. **Behind Node, the Node hop is the ceiling on light routes, not Go.** On hello, Node uses 1.26 cores just proxying while Go uses 0.74, so 63% of the server CPU is the proxy. Limiting Go to one core barely matters: hello 23.9k → 21.6k, get-item 15.6k → 13.5k.
4. **Switchyard: our numbers are close to Vercel's claim, but only for GET.** Drizzle TS → Go + Switchyard is 9.7k → 38.9k req/s on hello (**4.0×**, Vercel claims 4.3×). Switchyard itself burns 3.3 cores to Go's 1.6. **But in 16.5.0 every request with a body goes through Node** (`switchyard/routing/decide.go`: `if r.ContentLength != 0 { return "request body" }`), so POST/PUT Go routes take *two* hops and get **slower** than without Switchyard: create −22%, update −21%, webhook −18%. TS routes also lose 7–23% in every scenario except the report (extra hop in front of Node).
5. **Go isn't cheaper per request for large JSON.** The webhook costs Go **3.8× more CPU per request** (2.26 vs 0.60 ms). Limited to one core, Go does 1,160 req/s against TS's 2,012 (0.58×). Behind Node it only reaches 1.8× more throughput by burning 7.3 cores, and its p99 is **2× worse** than TS (66 vs 34 ms). V8's `JSON.parse` beats Go's `encoding/json` on a 100 KB body. **With `GOEXPERIMENT=jsonv2`** (§7.6), Go's p99 matches TS and its CPU drops 28%, but it still uses 2.7× more CPU per request.
6. **A 10-worker Node cluster catches up only on CPU-heavy routes, and at a high price.** It beats Go behind Node on the webhook (3.9k vs 3.7k) and gets close on the report (165 vs 191). But on light and I/O routes Drizzle on the cluster reaches only 44–71% of Go's req/s (hello 16.1k vs 23.9k; get-item 7.5k vs 15.6k; create 4.7k vs 10.2k). Raw SQL on the cluster does match Go on list (5.9k vs 5.8k). To get there it uses 7.8 cores against Go's 2.0, **3.2 GB RAM against ~0.5 GB** (Node + Go), and saturates the Mac (99% host CPU), so its p99 is 2–3× worse.
7. **Postgres view.** The rows fetched per request are identical across implementations (report ≈20k, list ≈590), which confirms the same SQL work. Postgres never ran out of CPU (max mean 146% of 200%, Go + Switchyard on list). On writes Go pushes the DB into its commit path: the top wait for Go create/update is `LWLock:WALWrite` (68–76% of sampled active backends), so the next ceiling is WAL flushing, not the runtime. On Drizzle list, Postgres backends mostly wait in `ClientRead`, waiting on the Node client.
8. **Docker Desktop on macOS costs more than Postgres itself.** On the report the host spends ~20–26 ms CPU per request on the Docker VM and port forwarder against ~5–6 ms inside Postgres (up to 2.5 extra cores). It's the same for every implementation, but it shrinks Go's headroom on DB-heavy routes on this machine.
9. **Cold start.** The server is ready in ~300 ms (cluster: 557 ms). The **first Go request after a fresh build took 434 ms**, against 8–27 ms after a restart, so the slow first request happens only on the first run of a new binary. The second Go request takes 1–3 ms.
10. **Build.** `next build` from a clean `.next` takes 8.4 s with a cold Go cache and 3.7 s with a warm one. The go-routes binary is 14.9 MB (5 routes + pgx), and the self-built Switchyard binary is 10.4 MB.
11. **The load generator wasn't the limit.** oha used ≤1 core. Host CPU stayed under 60% for TS runs, while Go runs went to 80–97% because Go fans out across all cores.

### 7.5 Follow-up checks: answering the obvious objections

After the main run we listed what a skeptical reader would say, and tested every point we could on this machine (`pnpm bench:extra`, ~25 min, Go behind Node):

| Objection | What we did | Why |
|---|---|---|
| "Your DB is on localhost. Real databases are across a network." | **+2 ms DB round trip** with Linux `netem` on the Postgres container (measured RTT 0.2 → 2.7 ms). Reran get-item, list, create, update, report. | In production the app and the database are separate machines. A managed Postgres in the same region is typically 1–3 ms away. On localhost a query returns in ~0.2 ms, so the runtime's own speed dominates. Over a network every request spends most of its time *waiting*, and waiting costs the same in Go and Node. If Go's 2.5× on CRUD only exists at localhost latency, the post must say so. The delay lives in the kernel, so it costs neither runtime any CPU. |
| "Go only lost the webhook because `encoding/json` is slow." | Rebuilt the Go routes with **`GOEXPERIMENT=jsonv2`** (Go 1.25+ swaps `encoding/json` onto the new v2 engine, no code change). Reran webhook, list, create. | It's a fair point: Go's v1 JSON decoder is known to be slow, and v2 is the official fix. It tells readers whether the "Go loses on big JSON" finding is permanent or a default setting. |
| "10-second runs are too short." | Reran hello, get-item, webhook at **30 s × 3**. | Checks that longer runs (more GC cycles, longer steady state) give the same numbers. |
| "One Mac, Docker Desktop, load generator on the same box." | Can't fix without a second machine. **Stated as a limitation.** | The overhead hits every implementation equally, so ratios hold better than absolute numbers. |
| "What about on Vercel?" | Not measurable: the adapter contract for native runtimes isn't final. | |

**Post blurb (draft):** *"Localhost databases flatter any runtime, because the query returns before you can blink. Real apps talk to a database over the network, so we added a 2 ms round trip to every query, which is what you'd see with a managed Postgres in the same region, and ran it again."*

Results: see §7.6.

### 7.6 Follow-up results

All in Go-behind-Node mode, 10 s × 3 runs at c=50 unless noted. Full tables: `bench/results/combined-node+node-long30s+node-dblat2ms+node-dblat2ms-pool50+node-jsonv2.md`.

**Network latency (+2 ms DB round trip, measured 0.2 → 2.7–3.3 ms), req/s:**

| scenario | impl | localhost | +2 ms, pool 10 | +2 ms, pool 50 |
|---|---|---:|---:|---:|
| get-item | TS Drizzle | 6,222 | 5,981 | 5,699 |
| get-item | TS raw | 7,532 | 7,225 | 6,522 |
| get-item | Go | 15,585 | **2,919** (0.49× TS) | **12,375** (2.17× TS) |
| list | TS Drizzle | 2,996 | 3,505 | 2,730 |
| list | Go | 5,800 | 2,809 (0.80× TS) | 6,144 (2.25× TS) |
| create | TS Drizzle | 4,091 | 2,428 | 3,936 |
| create | Go | 10,174 | 2,451 (1.01× TS) | 9,745 (2.48× TS) |
| update | TS Drizzle | 3,659 | 2,447 | 3,603 |
| update | Go | 9,781 | 2,465 (1.01× TS) | 9,294 (2.58× TS) |
| report c=50 | TS Drizzle / Go | 88 / 191 | 100 / 220 (2.2×) | |

- **With 10 connections, latency flips the result.** Go's get-item collapses to 2.9k req/s, half of TS. That's exactly 10 connections ÷ 3.4 ms per round trip: **pgx runs one query per connection**, so the pool caps throughput at `pool size ÷ round trip`. **postgres.js pipelines up to 100 queries per connection** (`max_pipeline: 100` default), so TS reads barely notice the latency. On writes both sides end up at the same ~2.4k cap.
- **With 50 connections, Go is back to 2.2–2.6× TS**, close to its localhost numbers, and with 2–3× better p99 (get-item 7 vs 18 ms). TS doesn't gain from a bigger pool, because pipelining already hid the latency.
- **The report is unaffected** (one query that streams 20k rows; the extra 2 ms is paid once).
- **Lesson:** Go's advantage holds with a networked database **if you size the pgx pool for the latency** (≈ target req/s × round trip). Go's default here is `max(4, cores)` = 10. That's fine on localhost and a hidden bottleneck across a network. Node developers on postgres.js get this behavior for free.

**`GOEXPERIMENT=jsonv2` (Go's new JSON engine under `encoding/json`, no code changes):**

| webhook (100 KB) | Go default | Go jsonv2 | TS |
|---|---:|---:|---:|
| req/s | 3,683 | **4,574** (+24%) | 1,944 |
| p99 | 66 ms | **33 ms** | 34 ms |
| CPU ms / request | 2.26 | **1.63** (−28%) | 0.61 |

- v2 fixes Go's webhook tail latency (now equal to TS) and cuts CPU by 28%. **Go still spends 2.7× more CPU per request than V8** on a 100 KB body. List/create barely change (small JSON).
- **Getting it built was a gotcha:** `GOEXPERIMENT=jsonv2 next build` is **silently ignored**. Turbopack compiles Go with a fixed environment (it sets `GOENV=off`, `GOTOOLCHAIN=local`, `GOPROXY=off`, `CGO_ENABLED=0`, and so on) and doesn't pass `GOEXPERIMENT` through. Workaround: point `TURBOPACK_GO` at a wrapper script that sets it (`bench/go-jsonv2.sh`). Also, **Turbopack's cache doesn't notice the Go environment changed**, so switching back reused the jsonv2 binary until `.next` was deleted. Check with `go version -m .next/server/go-routes-*`.

**30-second runs (30 s × 3) vs 10 s:** hello TS 9,838 vs 9,727, Go 23,420 vs 23,932. get-item TS 6,136 vs 6,222, Go 13,547 vs 15,585. Webhook TS 2,011 vs 2,003, Go 3,583 vs 3,683. Within 1–4%, except Go get-item at −13% (2.2× vs 2.5× TS). **Longer runs don't change any conclusion.**

**Between-session variance:** the same case can move up to ~18% between separate sessions (TS list: 2,996 in the main run, 3,505–3,549 in follow-ups), likely from DB state and macOS scheduling. **Ratios measured within one session are stable** (Go/TS list 1.94× → 1.98×), so the post quotes ratios, and absolute numbers only as context.

### 7.7 Smoke run vs real run

The 2-second smoke run pointed the right way. With longer runs and 50 connections, Go's lead on the report narrowed (smoke 3.0× → 2.2×), and the rest landed close. The big new results are finding 4 (Switchyard sends requests with a body through Node) and finding 6 (the cluster comparison).

---

## 8. When to use `route.go` vs `route.ts` (from our data)

**Good fit for Go**
- **Hot read endpoints and light CRUD.** 2.5× req/s and 2–3.5× better p99 behind Node. With Switchyard on GET: 2.9–4.0× vs Drizzle TS. **With a networked DB, size the pgx pool for the latency** (pool ≈ target req/s × round trip). At pgx's default of one per core, Go loses to postgres.js, which pipelines queries.
- **CPU-heavy aggregation over many rows** (the report): 2.2× vs Drizzle, 1.3× vs raw SQL, with ~half the p99 under load (377 vs 680 ms).
- **Memory-constrained hosts:** the Go process stays at 13–50 MB against 450–750 MB for Node.
- **Scaling on one box:** a 10-worker Node cluster uses ~4× the cores and ~6× the RAM and still reaches only 44–71% of Go's light-route throughput with Drizzle.

**Stay on TS (or fix TS first)**
- **Large JSON payloads** (webhooks, bulk imports): V8 parses JSON at ~¼–⅓ of Go's CPU cost per request. Go only wins on raw throughput by using more cores. If you do use Go here, build with `GOEXPERIMENT=jsonv2` (via a `TURBOPACK_GO` wrapper), which fixes the tail latency.
- **If you're on an ORM, measure raw SQL first.** It recovers 1.2–1.7× without a second language.
- Anything needing ISR / caching / static generation / `'use cache'`.
- Routes sharing types, validation (zod), or ORM schemas with the frontend.
- WebSockets, CGO dependencies, cross-compiled deploys.
- Production on Vercel or other hosts today (experimental, adapter contract not finalized).

**About `--experimental-new-server` (16.5.0)**
- Worth it for GET-heavy Go APIs (+4% on the report, +16% get-item, +41% list, +62% hello over Go behind Node).
- **Hurts** POST/PUT Go routes (they go through Node anyway) and all TS routes. Not shipped on npm.

---

## Sources
- [Next.js 16.5](https://nextjs.org/blog/next-16-5)
- [Native Languages in Next.js](https://nextjs.org/blog/native-languages-in-nextjs)
- [`route.go` API reference](https://nextjs.org/docs/app/api-reference/file-conventions/route-go)
- [Adapters: Invoking Entrypoints (Go runtime)](https://nextjs.org/docs/app/api-reference/adapters/invoking-entrypoints)
- [Hary Arrahman — route.go vs route.ts](https://haryarrahman.tech/blog/nextjs-route-go-vs-route-ts)
- [Sulat — hands-on guide](https://news.sulat.com/2026/12/04/nextjs-go-routes/)
- [levelupgo — benchmarks & limits](https://levelupgo.dev/blog/nextjs-go-route-handlers)
- [Medium — Go meets Next.js (canary)](https://tharindums.medium.com/go-meets-next-js-writing-backend-route-handlers-in-go-with-next-js-16-5-canary-4c2436fad8b7)
- [daily.dev discussion](https://daily.dev/posts/next-js-16-5-adds-experimental-go-route-handlers-and-faster-turbopack-builds-tnumuronq)
- [Robotostudio — 16.5 on a real site](https://robotostudio.com/blog/nextjs-16-5-for-dummies)
- [vercel/next.js PR #101898](https://github.com/vercel/next.js/pull/101898)
- [@rauchg on X](https://x.com/rauchg/status/2128184275874746566) · [@nextjs on X](https://x.com/nextjs/status/2128503272814391316)
- [Prisma vs pg study](https://isg-journal.com/isjea/article/view/1237)
