# Benchmark summary

Modes: `node-dblat2ms-pool50` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms-pool50 | get-item | ts | 50 | 5,699 | 1× | 8.38 | 10.43 | 18.38 | 25.04 | 44.04 | 1× | 6.3 | 100 | 0 |  |
| node-dblat2ms-pool50 | get-item | raw | 50 | 6,522 | 1.14× | 7.32 | 9.45 | 14.73 | 19.59 | 26.29 | 1.25× | 8.8 | 100 | 0 |  |
| node-dblat2ms-pool50 | get-item | go | 50 | 12,375 | 2.17× | 3.95 | 4.92 | 6.95 | 8.92 | 66.01 | 2.64× | 10.5 | 100 | 0 |  |
| node-dblat2ms-pool50 | list | ts | 50 | 2,730 | 1× | 18.37 | 21.71 | 29.89 | 34.85 | 40.05 | 1× | 4.1 | 100 | 0 |  |
| node-dblat2ms-pool50 | list | raw | 50 | 3,628 | 1.33× | 13.53 | 16.31 | 22.78 | 25.41 | 35.74 | 1.31× | 1 | 100 | 0 |  |
| node-dblat2ms-pool50 | list | go | 50 | 6,144 | 2.25× | 7.81 | 10.9 | 14.78 | 18.14 | 25.8 | 2.02× | 1.4 | 100 | 0 |  |
| node-dblat2ms-pool50 | create | ts | 50 | 3,936 | 1× | 12.53 | 15.32 | 22.12 | 26.72 | 54.96 | 1× | 4.9 | 100 | 0 |  |
| node-dblat2ms-pool50 | create | go | 50 | 9,745 | 2.48× | 4.96 | 6.31 | 9.21 | 14.81 | 27.93 | 2.4× | 1.2 | 100 | 0 |  |
| node-dblat2ms-pool50 | update | ts | 50 | 3,603 | 1× | 13.74 | 16.78 | 24.41 | 31.65 | 68.13 | 1× | 3.7 | 100 | 0 |  |
| node-dblat2ms-pool50 | update | go | 50 | 9,294 | 2.58× | 5.24 | 6.57 | 9.25 | 13.63 | 26.26 | 2.64× | 0.9 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms-pool50 | get-item | ts | 50 | 0.25 | 0.52 | 3,983 | 1.42 | 1.54 | 0 | 0 | 0 | 507 | 38 | 0 |
| node-dblat2ms-pool50 | get-item | raw | 50 | 0.22 | 0.48 | 4,473 | 1.46 | 1.56 | 0 | 0 | 0 | 509 | 38 | 0 |
| node-dblat2ms-pool50 | get-item | go | 50 | 0.21 | 0.5 | 4,874 | 1.17 | 1.26 | 1.36 | 1.47 | 0 | 574 | 39 | 0 |
| node-dblat2ms-pool50 | list | ts | 50 | 0.51 | 1.31 | 1,970 | 1.39 | 1.48 | 0 | 0 | 0 | 567 | 41 | 0 |
| node-dblat2ms-pool50 | list | raw | 50 | 0.4 | 0.92 | 2,485 | 1.46 | 1.53 | 0 | 0 | 0 | 567 | 41 | 0 |
| node-dblat2ms-pool50 | list | go | 50 | 0.59 | 1.17 | 1,706 | 1.69 | 1.86 | 1.9 | 2.08 | 0 | 567 | 41 | 0 |
| node-dblat2ms-pool50 | create | ts | 50 | 0.35 | 1.06 | 2,854 | 1.38 | 1.61 | 0 | 0 | 0 | 568 | 37 | 0 |
| node-dblat2ms-pool50 | create | go | 50 | 0.24 | 0.67 | 4,186 | 1.1 | 1.23 | 1.22 | 1.3 | 0 | 568 | 37 | 0 |
| node-dblat2ms-pool50 | update | ts | 50 | 0.38 | 1.07 | 2,661 | 1.35 | 1.46 | 0 | 0 | 0 | 551 | 36 | 0 |
| node-dblat2ms-pool50 | update | go | 50 | 0.25 | 0.69 | 3,992 | 1.12 | 1.24 | 1.2 | 1.27 | 0 | 531 | 36 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms-pool50 | get-item | ts | 50 | 23 | 25.8 | 238 | 0.04 | 0.27 | 0.97 | 0.52 | 4.2 | 0 | 0.2 | 2 | 97 | Client:ClientRead 56% | 3.3 | 1 | 0 |
| node-dblat2ms-pool50 | get-item | raw | 50 | 15 | 16.6 | 238 | 0.02 | 0.26 | 1.05 | 0.61 | 2.5 | 0 | 0.1 | 1 | 97 | Client:ClientRead 67% | 3 | 1 | 0 |
| node-dblat2ms-pool50 | get-item | go | 50 | 44 | 70.2 | 238 | 0.04 | 0.29 | 2.23 | 1.39 | 5.7 | 0 | 0.3 | 2 | 97 | Client:ClientRead 100% | 2.9 | 1 | 14 |
| node-dblat2ms-pool50 | list | ts | 50 | 68 | 78.2 | 258 | 0.25 | 0.8 | 1.44 | 0.77 | 23.7 | 0 | 13.7 | 39 | 100 | Client:ClientRead 100% | 14.2 | 650 | 0 |
| node-dblat2ms-pool50 | list | raw | 50 | 53 | 57.7 | 258 | 0.15 | 0.52 | 1.19 | 0.69 | 27.9 | 0 | 0.5 | 2 | 100 | CPU 79% | 12.7 | 585 | 0 |
| node-dblat2ms-pool50 | list | go | 50 | 125 | 146.9 | 257 | 0.21 | 0.58 | 2.39 | 1.18 | 41.8 | 0 | 1.4 | 4 | 100 | CPU 63% | 12.8 | 587 | 0 |
| node-dblat2ms-pool50 | create | ts | 50 | 58 | 73.1 | 314 | 0.15 | 0.71 | 1.94 | 0.84 | 4.2 | 140 | 18.5 | 50 | 100 | Client:ClientRead 78% | 10.5 | 18 | 0 |
| node-dblat2ms-pool50 | create | go | 50 | 102 | 128.9 | 329 | 0.1 | 0.43 | 3.02 | 1.13 | 4.9 | 280 | 5.7 | 14 | 100 | LWLock:WALWrite 67% | 8.7 | 0 | 1 |
| node-dblat2ms-pool50 | update | ts | 50 | 54 | 74.1 | 344 | 0.15 | 0.69 | 1.75 | 0.74 | 4.1 | 130 | 16.5 | 50 | 100 | Client:ClientRead 78% | 9.6 | 1 | 458 |
| node-dblat2ms-pool50 | update | go | 50 | 102 | 120.9 | 344 | 0.11 | 0.44 | 3.01 | 1.09 | 4.8 | 240 | 5.8 | 12 | 100 | LWLock:WALWrite 65% | 7.5 | 1 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms-pool50 | get-item | ts | 50 | 0.35 | 39 | 60 | 4,972 | 5,713 | 19.1 | 1 | 163,936 |  |
| node-dblat2ms-pool50 | get-item | raw | 50 | 0.43 | 42 | 48 | 5,723 | 7,103 | 18.5 | 1.2 | 193,581 |  |
| node-dblat2ms-pool50 | get-item | go | 50 | 0.46 | 75 | 80 | 11,202 | 14,434 | 17.4 | 2.5 | 380,291 |  |
| node-dblat2ms-pool50 | list | ts | 50 | 0.19 | 43 | 52 | 2,720 | 2,970 | 163.6 | 6.1 | 84,271 |  |
| node-dblat2ms-pool50 | list | raw | 50 | 0.25 | 40 | 52 | 3,617 | 3,700 | 92 | 8 | 109,561 |  |
| node-dblat2ms-pool50 | list | go | 50 | 0.39 | 84 | 90 | 6,022 | 6,227 | 23.8 | 13.6 | 184,067 |  |
| node-dblat2ms-pool50 | create | ts | 50 | 0.32 | 52 | 64 | 3,813 | 4,273 | 62.3 | 0.6 | 120,319 |  |
| node-dblat2ms-pool50 | create | go | 50 | 0.37 | 77 | 83 | 9,660 | 9,931 | 20.3 | 1.5 | 293,517 |  |
| node-dblat2ms-pool50 | update | ts | 50 | 0.29 | 48 | 56 | 3,535 | 3,852 | 50.7 | 0.5 | 110,003 |  |
| node-dblat2ms-pool50 | update | go | 50 | 0.37 | 78 | 92 | 9,252 | 9,447 | 19.7 | 1.4 | 280,072 |  |

## Server lifecycle

| mode | DB RTT ms | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms-pool50 | 3 | 310 | 3.7 | 520.6 | 2.4 | 120 | 13 | 0 | 505 | 36 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
