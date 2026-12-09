# Benchmark summary

Modes: `node-long30s` (30s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-long30s | hello | ts | 50 | 9,838 | 1× | 4.64 | 6.34 | 8.75 | 10.73 | 46.72 | 1× | 0.2 | 100 | 0 |  |
| node-long30s | hello | go | 50 | 23,420 | 2.38× | 1.96 | 2.87 | 4.51 | 6.14 | 65.07 | 1.94× | 5 | 100 | 0 |  |
| node-long30s | get-item | ts | 50 | 6,136 | 1× | 7.61 | 9.52 | 18.44 | 21.78 | 66.72 | 1× | 3 | 100 | 0 |  |
| node-long30s | get-item | raw | 50 | 7,138 | 1.16× | 6.56 | 8.47 | 16.02 | 18.79 | 55.53 | 1.15× | 2.3 | 100 | 0 |  |
| node-long30s | get-item | go | 50 | 13,547 | 2.21× | 3.34 | 5 | 7.05 | 8.72 | 40.62 | 2.62× | 7.7 | 100 | 0 |  |
| node-long30s | webhook | ts | 50 | 2,011 | 1× | 24.26 | 27.54 | 33.35 | 39.97 | 278.69 | 1× | 0.4 | 100 | 0 |  |
| node-long30s | webhook | go | 50 | 3,583 | 1.78× | 7.08 | 33.34 | 67.02 | 101.33 | 173.03 | 0.5× | 1.6 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-long30s | hello | ts | 50 | 0.15 | 0.15 | 6,596 | 1.49 | 1.54 | 0 | 0 | 0 | 502 | 22 | 0 |
| node-long30s | hello | go | 50 | 0.09 | 0.09 | 11,757 | 1.25 | 1.31 | 0.74 | 0.81 | 0 | 503 | 24 | 0 |
| node-long30s | get-item | ts | 50 | 0.24 | 0.46 | 4,110 | 1.48 | 1.6 | 0 | 0 | 0 | 515 | 25 | 0 |
| node-long30s | get-item | raw | 50 | 0.21 | 0.43 | 4,709 | 1.51 | 1.61 | 0 | 0 | 0 | 515 | 24 | 0 |
| node-long30s | get-item | go | 50 | 0.19 | 0.46 | 5,151 | 1.17 | 1.26 | 1.45 | 1.59 | 0 | 518 | 25 | 0 |
| node-long30s | webhook | ts | 50 | 0.59 | 0.6 | 1,710 | 1.18 | 1.45 | 0 | 0 | 0 | 559 | 53 | 0 |
| node-long30s | webhook | go | 50 | 2.35 | 2.36 | 425 | 1.01 | 1.2 | 7.41 | 7.61 | 0 | 570 | 53 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-long30s | hello | ts | 50 | 0 | 13.3 | 69 | 0 | 0 | 0.01 | 0.01 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 17 |
| node-long30s | hello | go | 50 | 0 | 1.9 | 68 | 0 | 0 | 0.02 | 0 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 0 |
| node-long30s | get-item | ts | 50 | 24 | 33.1 | 105 | 0.04 | 0.22 | 0.86 | 0.48 | 4.7 | 3 | 0.17 | 1 | 20 | CPU 84% | 3.1 | 1 | 1 |
| node-long30s | get-item | raw | 50 | 16 | 17.8 | 105 | 0.02 | 0.22 | 0.93 | 0.58 | 2.9 | 2 | 0.1 | 1 | 20 | CPU 69% | 3 | 1 | 0 |
| node-long30s | get-item | go | 50 | 47 | 55.4 | 106 | 0.04 | 0.26 | 2.11 | 1.43 | 6.3 | 1 | 0.23 | 2 | 20 | Client:ClientRead 85% | 3 | 1 | 0 |
| node-long30s | webhook | ts | 50 | 0 | 0.7 | 106 | 0 | 0.01 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 0.2 | 0 | 0 |
| node-long30s | webhook | go | 50 | 0 | 0.6 | 106 | 0 | 0.01 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 0 | 0 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-long30s | hello | ts | 50 | 0.47 | 25 | 38 | 9,797 | 9,847 | 18 | 0.5 | 884,593 |  |
| node-long30s | hello | go | 50 | 0.38 | 35 | 94 | 22,008 | 24,904 | 14.9 | 0.7 | 2,110,275 |  |
| node-long30s | get-item | ts | 50 | 0.36 | 38 | 57 | 5,773 | 6,177 | 38.3 | 1.1 | 542,771 |  |
| node-long30s | get-item | raw | 50 | 0.43 | 40 | 64 | 6,876 | 7,262 | 36.7 | 1.3 | 638,374 |  |
| node-long30s | get-item | go | 50 | 0.46 | 76 | 87 | 12,813 | 15,348 | 14.7 | 2.7 | 1,251,418 |  |
| node-long30s | webhook | ts | 50 | 0.12 | 17 | 38 | 1,997 | 2,016 | 94.6 | 0.3 | 180,794 |  |
| node-long30s | webhook | go | 50 | 0.17 | 91 | 95 | 3,563 | 3,691 | 18.2 | 0.5 | 325,265 |  |

## Server lifecycle

| mode | DB RTT ms | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-long30s | 0.35 | 323 | 2.8 | 35.5 | 1.1 | 121 | 13 | 0 | 446 | 48 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
