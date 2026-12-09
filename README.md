# route.go vs route.ts on a real Postgres app

An independent benchmark of Next.js 16.5's experimental Go Route Handlers (`route.go`, enabled with `experimental.goRoutes: true`) against TypeScript Route Handlers (`route.ts`) in the same Next.js app. Most published `route.go` numbers come from hello-world and prime-sieve routes. This one uses a Postgres-backed CRUD API, because most real route handlers spend their time waiting on a database. Every endpoint has three implementations that return byte-identical JSON: TypeScript with Drizzle ORM, TypeScript with raw SQL (no ORM), and Go with pgx. The repo also measures the Go-based `next start --experimental-new-server` ("Switchyard"), which npm does not ship and which is built here from Vercel's source.

Full methodology, tables and discussion: [`docs/RESEARCH.md`](docs/RESEARCH.md). Raw data: [`bench/results/`](bench/results/).

## Results at a glance

Next.js 16.5.0, measured 2026-12-04. Absolute req/s moved by up to ~18% between sessions on this machine, so treat **ratios measured within one session** as the result and absolute numbers as context.

**Go behind Node (`goRoutes: true` only) vs Drizzle TS, c=50:**

| Scenario | What it does | Go ÷ Drizzle TS (req/s) |
|---|---|---:|
| hello | Static JSON, no DB | 2.5× |
| get-item | One indexed read | 2.5× |
| list | Filtered list of 50 rows | 1.9× |
| create | Validate + insert | 2.5× |
| update | Validate + update | 2.7× |
| report, c=1 | Fetch 20k rows, aggregate in the handler | 1.9× |
| report, c=50 | Same | 2.2× |
| webhook | HMAC + parse a ~100 KB JSON body | 1.8× |

What the follow-up checks changed:

- **Go behind Node handles 1.8–2.7× the requests of Drizzle TS** in every scenario, with 1.6–3.5× better p99 everywhere except the webhook.
- **Much of that is the ORM.** Raw SQL in TS is 1.2–1.7× faster than Drizzle. Against raw SQL, Go's lead shrinks to 1.1–2.1×. On the report at c=1, raw TS is within 1.1× of Go and uses less CPU per request (8.6 vs 10.1 ms).
- **A networked database can flip the result.** With +2 ms added to every DB round trip and pgx's default pool of 10 connections, Go drops to **0.49× TS on get-item** and ~1.0× on writes (1.01×). With a 50-connection pool it is back to **2.2–2.6× TS**. postgres.js pipelines queries on each connection, pgx runs one query per connection, so pgx throughput is capped at pool size ÷ round trip. Size the pool at roughly target req/s × round trip.
- **Large JSON costs Go more CPU.** On the 100 KB webhook Go uses **3.8× the CPU per request** of TS (2.26 vs 0.60 ms) and has 2× worse p99 (66 vs 34 ms). It wins on throughput only by using more cores. Rebuilt with `GOEXPERIMENT=jsonv2`, Go's p99 matches TS (33 vs 34 ms) and its CPU drops 28%, but it still uses **2.7× the CPU** per request.
- **A 10-worker Node cluster is not a cheap substitute.** It uses ~3.2 GB of RAM against ~0.5 GB for Node + Go, and with Drizzle it reaches only **44–71% of Go's throughput** on light and I/O routes. It catches up only on CPU-heavy routes (it beats Go on the webhook, 3.9k vs 3.7k req/s).
- **Switchyard helps GET, not writes.** Drizzle TS → Go + Switchyard on hello is 4.0× (Vercel claims 4.3×). In 16.5.0 every request with a body still goes through Node, so POST/PUT Go routes get slower with the flag: create −22%, update −21%, webhook −18%. TS routes lose 7–23% in every scenario except the report.
- **Longer runs agree.** 30 s runs landed within 1–4% of the 10 s runs, except Go get-item at −13% (2.2× vs 2.5× TS).

All requests returned 2xx, run-to-run CV was ≤11% (mostly <5%), there were no thermal warnings, and Postgres never hit its CPU cap.

## How route.go works

A `route.go` file is a normal `net/http` handler in `package route`:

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

`next build` compiles every `route.go` directory into one statically linked executable (`.next/server/go-routes-<hash>`, CGO disabled, for the build host's OS/arch). Go is not needed at runtime. In production all Go routes share that single process, which starts lazily on the first Go request.

Who receives the HTTP request first depends on the mode:

```
goRoutes: true (default in 16.5):
  client ──▶ Node (routing, rewrites, proxy.ts) ──local HTTP──▶ Go process runs route.go

goRoutes + next start --experimental-new-server (Switchyard):
  client ──▶ Go server (Switchyard) ─┬──▶ Go process runs route.go     (no Node hop)
                                     └──▶ Node (pages, route.ts)       (extra hop)
                                          also: any Go request with a body, in 16.5.0
```

With only the config flag, the handler logic (parsing, JSON, SQL, CPU work) runs entirely in Go; Node acts as a reverse proxy in front of it. On hello, 63% of server CPU went to the Node proxy. Switchyard removes that hop for Go routes and adds one for everything else. See [`docs/RESEARCH.md`](docs/RESEARCH.md) §2–3 for runtime semantics and limitations (no ISR, no WebSockets, no CGO, Turbopack only, one shared process for all Go routes).

## Test app

| Implementation | Stack |
|---|---|
| `ts` | `route.ts` + Drizzle ORM on postgres.js |
| `raw` | `route.ts` + the same postgres.js client, plain SQL (separates ORM cost from runtime cost) |
| `go` | `route.go` + pgx/v5 `pgxpool`, plain SQL |

Fairness rules:

- Same validation, SQL and algorithms in both languages (`lib/*.ts` mirrors `internal/*/*.go`).
- Same DB pool size on both sides (`DB_POOL_SIZE`, default 10).
- TS `GET` handlers call `await connection()`. With Cache Components on, a handler that reads no request data would otherwise be prerendered as a static file.
- Go responses are normalized to match `Response.json()` byte for byte (no trailing newline, `createdAt` as UTC with milliseconds).
- Implementations run interleaved (ts → raw → go) at each concurrency level, after a 3 s warm-up, on a fresh 100k-row database per mode.
- Server CPU and RSS are sampled per process (Node, Go routes binary, Switchyard), alongside Postgres container stats and `pg_stat_activity`.

## Setup

| | |
|---|---|
| Machine | Apple M5, 10 cores, 16 GB, macOS 26.7 |
| Next.js | 16.5.0 (Turbopack, `experimental.goRoutes: true`, `cacheComponents: true`) |
| Node | 24.21 |
| Go | 1.26.1 (pgx needs 1.25+; Next.js needs 1.24+) |
| Postgres | 17.12 in Docker Desktop, capped at 2 CPUs / 2 GB, seeded with 100k rows |
| Load generator | oha 1.17, same machine |
| Run length | 10 s × 3 runs per case, median reported |
| Concurrency | 50 (report also at 1) |
| DB connections | 10 in every mode (cluster: 1 per worker × 10 workers) |
| Follow-ups | +2 ms DB latency via `netem` (pool 10 and 50), `GOEXPERIMENT=jsonv2`, 30 s × 3 runs |

## Caveats

- **One machine.** Server, Postgres and the load generator share the same Mac. oha used ≤1 core, but everything competes for the same 10 cores.
- **Docker Desktop networking is expensive.** Every DB byte crosses Docker's userspace port forwarder and VM boundary. On the report the host spent ~20–26 ms CPU per request on Docker against ~5–6 ms inside Postgres. It hits every implementation equally, but it shrinks Go's headroom on DB-heavy routes. Native Linux containers would mostly remove it.
- **Postgres is capped at 2 CPUs** so the DB budget stays fixed. It never hit the cap in the published runs.
- **The +2 ms latency is simulated** with `netem` on the Postgres container, not a real network.
- **Not measured on Vercel or other hosts.** The adapter contract for native runtimes is not final yet.
- **Quote ratios, not absolutes.** A Linux server would give different absolute numbers, and the same case moved up to ~18% between sessions here. Ratios within one session were stable (Go/TS list 1.94× → 1.98×).
- **Experimental feature.** `route.go` changed a lot across canaries. These results are for 16.5.0 only.

## Reproduce it

Prerequisites: Node 24, pnpm, Go 1.25+ (tested with 1.26), Docker, and [oha](https://github.com/hatoo/oha). The bench scripts use macOS tools (`caffeinate`, `pmset`); on Linux you would need to adjust them.

```bash
pnpm install
brew install oha                 # load generator
pnpm db:up                       # Postgres 17 on localhost:5433, seeded with 100k rows
go mod download                  # next build doesn't download Go modules
pnpm build
pnpm start                       # demo page at http://localhost:3000
```

No `.env` is required: both runtimes default to `postgres://bench:bench@localhost:5433/bench` and `WEBHOOK_SECRET=bench-secret`.

Benchmarks (keep the machine idle; stop the `pnpm start` server first):

```bash
pnpm db:reset && sleep 5         # fresh seed (create/update mutate rows)
pnpm bench                       # route.go behind Node (goRoutes only)

pnpm switchyard                  # once: build the Switchyard binary npm doesn't ship → ./bin/switchyard
pnpm bench:switchyard            # route.go behind Switchyard (--experimental-new-server)

pnpm bench:gomaxprocs1           # control: Go limited to one core
node bench/run.mjs --mode cluster --workers 10   # control: 10 Node workers, 1 DB connection each

pnpm bench:summary bench/results/<dir> [<dir>...]   # markdown + JSON summary
```

Or run the published set unattended:

```bash
pnpm bench:full      # ~45 min: fresh DB before each mode, build metrics, node, switchyard, GOMAXPROCS=1, cluster
pnpm bench:extra     # ~25 min: 30 s runs, +2 ms DB latency (pool 10 and 50), GOEXPERIMENT=jsonv2
pnpm bench:build     # build time and binary sizes only
```

`pnpm bench:full --full` runs 30 s × 5 runs at c=1,50,200 (about 9 hours). Run a subset of the follow-ups with `STEPS=jsonv2 bash bench/extra.sh`. Runner options: `--duration 10s --runs 3 --conc 1,50,200 --only hello,report`. The +2 ms latency step pulls a small Alpine image to run `tc` against the Postgres container (`node bench/db-latency.mjs 2`, remove with `0`).

### Gotchas

- **`GOEXPERIMENT` is silently dropped by `next build`.** Turbopack compiles Go with a fixed environment, so `GOEXPERIMENT=jsonv2 pnpm build` produces a default binary. Point `TURBOPACK_GO` at a wrapper that sets it, [`bench/go-jsonv2.sh`](bench/go-jsonv2.sh) (set `REAL_GO` if your `go` is not at `/opt/homebrew/bin/go`):

  ```bash
  rm -rf .next
  TURBOPACK_GO="$PWD/bench/go-jsonv2.sh" pnpm build
  go version -m .next/server/go-routes-* | grep GOEXPERIMENT   # confirm it took
  ```

- **Stale `.next` cache.** Turbopack does not notice a changed Go environment, so switching back to a default build reuses the jsonv2 binary. Delete `.next` whenever you switch. `bench/extra.sh` does this for you and restores a default build on exit.
- **Switchyard binary missing from npm.** `next@16.5.0` ships only `targets.json`, so `--experimental-new-server` fails out of the box. [`scripts/build-switchyard.sh`](scripts/build-switchyard.sh) compiles Vercel's source at the installed version's tag; the runner passes it via `__NEXT_EXPERIMENTAL_SWITCHYARD_BINARY`.
- **`go mod tidy` fails** on route folders like `[id]` (invalid import path). Add Go dependencies with `go get <pkg>@<version>` instead.
- **Cache Components can prerender a TS `GET` handler** that reads no request data, turning the endpoint into a static file. The TS routes here call `await connection()` to keep them dynamic.

## Project layout

```
app/api/go/**/route.go     Go handlers (package route, pgx)
app/api/ts/**/route.ts     TS handlers (Drizzle)
app/api/raw/**/route.ts    TS handlers (raw SQL control)
internal/                  shared Go code: db pool, items, report, webhook, httpx
lib/                       shared TS code: schema, db, items, report, webhook, raw
db/init.sql                schema + 100k deterministic seed rows
bench/run.mjs              runner: starts the server per mode, drives oha, samples CPU/RSS/DB
bench/sampler.mjs          per-process CPU/RSS, docker stats, pg_stat_activity, host CPU
bench/summarize.mjs        medians → summary.md / summary.json
bench/cluster-server.mjs   10-worker node:cluster control
bench/full.sh, extra.sh    unattended main run and follow-up checks
bench/db-latency.mjs       adds/removes simulated DB latency (netem)
bench/results/             raw oha JSON, per-run CPU/RSS, summaries, logs
scripts/build-switchyard.sh  builds the Switchyard binary from Vercel's source
docs/RESEARCH.md           full write-up
```

## Further reading

- [`docs/RESEARCH.md`](docs/RESEARCH.md): how `route.go` works, others' benchmarks, full result tables (throughput, p99, CPU per request, memory, Postgres wait events, cold start, build), and when to use `route.go` vs `route.ts`.
- [`bench/results/combined-node+switchyard+node-gomaxprocs1+cluster-w10.md`](bench/results/combined-node+switchyard+node-gomaxprocs1+cluster-w10.md): all main-run tables.
- [`bench/results/combined-node+node-long30s+node-dblat2ms+node-dblat2ms-pool50+node-jsonv2.md`](bench/results/combined-node+node-long30s+node-dblat2ms+node-dblat2ms-pool50+node-jsonv2.md): follow-up tables.
- Next.js docs: [Next.js 16.5](https://nextjs.org/blog/next-16-5), [`route.go` API reference](https://nextjs.org/docs/app/api-reference/file-conventions/route-go).
