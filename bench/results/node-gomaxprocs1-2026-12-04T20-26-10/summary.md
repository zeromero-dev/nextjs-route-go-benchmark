# Benchmark summary

Modes: `node-gomaxprocs1` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-gomaxprocs1 | hello | ts | 50 | 9,552 | 1× | 4.82 | 6.49 | 9.12 | 11.18 | 49.97 | 1× | 0.3 | 100 | 0 |  |
| node-gomaxprocs1 | hello | go | 50 | 21,609 | 2.26× | 2.16 | 3.03 | 4.63 | 5.67 | 38.4 | 1.97× | 0.9 | 100 | 0 |  |
| node-gomaxprocs1 | get-item | ts | 50 | 5,386 | 1× | 8.86 | 11 | 20.14 | 24.45 | 78.02 | 1× | 1.1 | 100 | 0 |  |
| node-gomaxprocs1 | get-item | raw | 50 | 6,438 | 1.2× | 7.43 | 9.53 | 18.02 | 20.27 | 52.22 | 1.12× | 0.5 | 100 | 0 |  |
| node-gomaxprocs1 | get-item | go | 50 | 13,454 | 2.5× | 3.39 | 5.13 | 7.46 | 9.57 | 22.32 | 2.7× | 1.3 | 100 | 0 |  |
| node-gomaxprocs1 | report | ts | 1 | 75 | 1× | 13.34 | 14.27 | 17.99 | 27.62 | 29.01 | 1× | 1.8 | 100 | 0 |  |
| node-gomaxprocs1 | report | raw | 1 | 99 | 1.32× | 10.14 | 11.42 | 14 | 20.98 | 23.83 | 1.28× | 0.5 | 100 | 0 |  |
| node-gomaxprocs1 | report | go | 1 | 114 | 1.52× | 8.68 | 9.36 | 9.93 | 13.72 | 24.23 | 1.81× | 4.9 | 100 | 0 |  |
| node-gomaxprocs1 | report | ts | 50 | 83 | 1× | 613.59 | 660.72 | 670.95 | 694.65 | 822.59 | 1× | 0.4 | 100 | 0 |  |
| node-gomaxprocs1 | report | raw | 50 | 119 | 1.43× | 427.89 | 455.12 | 464.69 | 478.16 | 549.34 | 1.44× | 0.7 | 100 | 0 |  |
| node-gomaxprocs1 | report | go | 50 | 143 | 1.72× | 348.77 | 412.24 | 572.43 | 817.17 | 972.84 | 1.17× | 0.1 | 100 | 0 |  |
| node-gomaxprocs1 | webhook | ts | 50 | 2,012 | 1× | 24.22 | 27.67 | 33.42 | 93.61 | 208.47 | 1× | 3.3 | 100 | 0 |  |
| node-gomaxprocs1 | webhook | go | 50 | 1,160 | 0.58× | 26.04 | 44.62 | 428.46 | 521.2 | 666.8 | 0.08× | 0.3 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-gomaxprocs1 | hello | ts | 50 | 0.16 | 0.16 | 6,378 | 1.49 | 1.55 | 0 | 0 | 0 | 506 | 18 | 0 |
| node-gomaxprocs1 | hello | go | 50 | 0.08 | 0.08 | 12,762 | 1.24 | 1.3 | 0.44 | 0.46 | 0 | 509 | 18 | 0 |
| node-gomaxprocs1 | get-item | ts | 50 | 0.27 | 0.52 | 3,659 | 1.47 | 1.57 | 0 | 0 | 0 | 531 | 22 | 0 |
| node-gomaxprocs1 | get-item | raw | 50 | 0.23 | 0.46 | 4,290 | 1.5 | 1.6 | 0 | 0 | 0 | 531 | 22 | 0 |
| node-gomaxprocs1 | get-item | go | 50 | 0.15 | 0.42 | 6,693 | 1.19 | 1.27 | 0.81 | 0.86 | 0 | 531 | 22 | 0 |
| node-gomaxprocs1 | report | ts | 1 | 12.14 | 32 | 82 | 0.91 | 1.01 | 0 | 0 | 0 | 592 | 40 | 0 |
| node-gomaxprocs1 | report | raw | 1 | 9.68 | 29.86 | 103 | 0.96 | 1.07 | 0 | 0 | 0 | 573 | 40 | 0 |
| node-gomaxprocs1 | report | go | 1 | 7.22 | 25.37 | 138 | 0.04 | 0.12 | 0.79 | 0.82 | 0 | 567 | 39 | 0 |
| node-gomaxprocs1 | report | ts | 50 | 14.13 | 32.08 | 71 | 1.17 | 1.29 | 0 | 0 | 0 | 597 | 39 | 0 |
| node-gomaxprocs1 | report | raw | 50 | 8.97 | 27.07 | 112 | 1.08 | 1.17 | 0 | 0 | 0 | 600 | 27 | 0 |
| node-gomaxprocs1 | report | go | 50 | 7.23 | 29.34 | 138 | 0.06 | 0.16 | 0.97 | 1.01 | 0 | 571 | 41 | 0 |
| node-gomaxprocs1 | webhook | ts | 50 | 0.59 | 0.61 | 1,693 | 1.19 | 1.3 | 0 | 0 | 0 | 635 | 26 | 0 |
| node-gomaxprocs1 | webhook | go | 50 | 1.29 | 1.31 | 778 | 0.49 | 0.58 | 1 | 1.02 | 0 | 504 | 24 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-gomaxprocs1 | hello | ts | 50 | 0 | 14.9 | 69 | 0 | 0 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 17 |
| node-gomaxprocs1 | hello | go | 50 | 0 | 0.4 | 69 | 0 | 0 | 0.01 | 0 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 0 |
| node-gomaxprocs1 | get-item | ts | 50 | 23 | 31 | 106 | 0.04 | 0.25 | 0.86 | 0.48 | 4 | 0 | 0.3 | 1 | 20 | CPU 89% | 3.5 | 1 | 1 |
| node-gomaxprocs1 | get-item | raw | 50 | 15 | 18.1 | 106 | 0.02 | 0.23 | 0.92 | 0.56 | 2.6 | 0 | 0.1 | 1 | 20 | Client:ClientRead 83% | 3 | 1 | 0 |
| node-gomaxprocs1 | get-item | go | 50 | 44 | 56.2 | 106 | 0.03 | 0.27 | 2.17 | 1.45 | 5.8 | 0 | 0.3 | 2 | 20 | Client:ClientRead 67% | 2.8 | 1 | 0 |
| node-gomaxprocs1 | report | ts | 1 | 30 | 81.5 | 108 | 4.03 | 19.85 | 0.7 | 0.76 | 61.1 | 0 | 0.3 | 1 | 20 | CPU 100% | 416.7 | 21,701 | 0 |
| node-gomaxprocs1 | report | raw | 1 | 40 | 43.1 | 108 | 4.07 | 20.18 | 0.96 | 1.04 | 81.5 | 0 | 0.4 | 1 | 20 | CPU 100% | 375.2 | 19,536 | 0 |
| node-gomaxprocs1 | report | go | 1 | 47 | 62.7 | 108 | 4.14 | 18.07 | 1.02 | 1.11 | 87.6 | 0 | 0.6 | 1 | 20 | CPU 94% | 379.2 | 19,751 | 0 |
| node-gomaxprocs1 | report | ts | 50 | 50 | 67.8 | 141 | 6 | 17.95 | 0.8 | 0.68 | 67.7 | 1 | 1 | 10 | 20 | CPU 67% | 411.9 | 21,451 | 0 |
| node-gomaxprocs1 | report | raw | 50 | 70 | 98.5 | 131 | 5.84 | 18.1 | 1.16 | 1.03 | 101 | 0 | 0.1 | 10 | 20 | CPU 67% | 368.1 | 19,170 | 0 |
| node-gomaxprocs1 | report | go | 50 | 76 | 92.9 | 112 | 5.34 | 22.13 | 1.53 | 1.64 | 116.3 | 1 | 0.4 | 4 | 20 | CPU 100% | 380.4 | 19,811 | 0 |
| node-gomaxprocs1 | webhook | ts | 50 | 0 | 1.5 | 107 | 0 | 0.01 | 0.02 | 0.01 | 0 | 1 | 0 | 0 | 20 |  | 0.7 | 38 | 0 |
| node-gomaxprocs1 | webhook | go | 50 | 0 | 0.5 | 107 | 0 | 0.03 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 0 | 0 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-gomaxprocs1 | hello | ts | 50 | 0.46 | 26 | 64 | 9,510 | 9,572 | 15.1 | 0.5 | 286,464 |  |
| node-gomaxprocs1 | hello | go | 50 | 0.35 | 29 | 51 | 21,529 | 21,964 | 14.8 | 0.6 | 651,217 |  |
| node-gomaxprocs1 | get-item | ts | 50 | 0.34 | 38 | 52 | 5,286 | 5,431 | 79.9 | 1 | 161,181 |  |
| node-gomaxprocs1 | get-item | raw | 50 | 0.41 | 42 | 53 | 6,420 | 6,499 | 55.7 | 1.2 | 193,681 |  |
| node-gomaxprocs1 | get-item | go | 50 | 0.47 | 72 | 88 | 13,098 | 13,487 | 20.1 | 2.7 | 400,567 |  |
| node-gomaxprocs1 | report | ts | 1 | 0.01 | 30 | 50 | 73 | 76 |  | 0 | 2,234 |  |
| node-gomaxprocs1 | report | raw | 1 | 0.01 | 36 | 49 | 99 | 100 |  | 0.1 | 2,973 |  |
| node-gomaxprocs1 | report | go | 1 | 0.01 | 33 | 42 | 109 | 122 |  | 0.1 | 3,453 |  |
| node-gomaxprocs1 | report | ts | 50 | 0.01 | 32 | 64 | 82 | 83 |  | 0.1 | 2,550 |  |
| node-gomaxprocs1 | report | raw | 50 | 0.01 | 39 | 64 | 119 | 121 |  | 0.1 | 3,664 |  |
| node-gomaxprocs1 | report | go | 50 | 0.01 | 47 | 54 | 143 | 143 |  | 0.1 | 4,438 |  |
| node-gomaxprocs1 | webhook | ts | 50 | 0.12 | 21 | 43 | 1,874 | 2,012 | 69.2 | 0.3 | 59,047 |  |
| node-gomaxprocs1 | webhook | go | 50 | 0.04 | 22 | 30 | 1,157 | 1,166 | 3.8 | 0.2 | 34,996 |  |

## Server lifecycle

| mode | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-gomaxprocs1 | 300 | 3.2 | 8 | 1 | 121 | 12 | 0 | 418 | 24 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
