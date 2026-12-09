# Benchmark summary

Modes: `node-jsonv2` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-jsonv2 | list | ts | 50 | 3,549 | 1× | 13.58 | 15.96 | 21.42 | 26.89 | 98.92 | 1× | 2.9 | 100 | 0 |  |
| node-jsonv2 | list | raw | 50 | 4,699 | 1.32× | 10.29 | 11.75 | 16.69 | 19.39 | 67.1 | 1.28× | 4.3 | 100 | 0 |  |
| node-jsonv2 | list | go | 50 | 7,043 | 1.98× | 6.68 | 9.68 | 13.31 | 17.74 | 26.03 | 1.61× | 8.8 | 100 | 0 |  |
| node-jsonv2 | create | ts | 50 | 3,927 | 1× | 12.45 | 15.46 | 21.05 | 25.46 | 78.14 | 1× | 1.1 | 100 | 0 |  |
| node-jsonv2 | create | go | 50 | 9,564 | 2.44× | 5.09 | 6.49 | 8.99 | 23.11 | 33.83 | 2.34× | 1.9 | 100 | 0 |  |
| node-jsonv2 | webhook | ts | 50 | 1,944 | 1× | 24.89 | 28.92 | 34.22 | 91.87 | 320.61 | 1× | 2.9 | 100 | 0 |  |
| node-jsonv2 | webhook | go | 50 | 4,574 | 2.35× | 10.68 | 18.59 | 33.1 | 48.21 | 80.85 | 1.03× | 1.7 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-jsonv2 | list | ts | 50 | 0.41 | 1.01 | 2,415 | 1.47 | 1.58 | 0 | 0 | 0 | 505 | 31 | 0 |
| node-jsonv2 | list | raw | 50 | 0.31 | 0.74 | 3,185 | 1.47 | 1.53 | 0 | 0 | 0 | 511 | 31 | 0 |
| node-jsonv2 | list | go | 50 | 0.58 | 1.05 | 1,713 | 1.58 | 1.77 | 2.53 | 2.89 | 0 | 513 | 31 | 0 |
| node-jsonv2 | create | ts | 50 | 0.35 | 1.03 | 2,868 | 1.37 | 1.45 | 0 | 0 | 0 | 510 | 29 | 0 |
| node-jsonv2 | create | go | 50 | 0.25 | 0.67 | 4,082 | 1.1 | 1.2 | 1.23 | 1.32 | 0 | 517 | 29 | 0 |
| node-jsonv2 | webhook | ts | 50 | 0.61 | 0.64 | 1,628 | 1.19 | 1.32 | 0 | 0 | 0 | 543 | 50 | 0 |
| node-jsonv2 | webhook | go | 50 | 1.63 | 1.64 | 612 | 1.11 | 1.21 | 6.4 | 6.69 | 0 | 539 | 50 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-jsonv2 | list | ts | 50 | 46 | 96 | 105 | 0.14 | 0.59 | 1.34 | 0.77 | 30 | 0 | 3.2 | 10 | 20 | Client:ClientRead 87% | 14.7 | 679 | 0 |
| node-jsonv2 | list | raw | 50 | 63 | 70.3 | 105 | 0.13 | 0.42 | 1.25 | 0.73 | 35.2 | 0 | 0.8 | 4 | 20 | CPU 89% | 12.7 | 587 | 0 |
| node-jsonv2 | list | go | 50 | 114 | 147.9 | 105 | 0.16 | 0.47 | 2.18 | 1.09 | 46 | 0 | 2.1 | 6 | 20 | CPU 88% | 12.7 | 584 | 12 |
| node-jsonv2 | create | ts | 50 | 54 | 75.4 | 156 | 0.14 | 0.68 | 1.88 | 0.8 | 4.4 | 160 | 5.2 | 10 | 20 | Client:ClientRead 61% | 10.3 | 0 | 1 |
| node-jsonv2 | create | go | 50 | 92 | 112 | 169 | 0.1 | 0.43 | 2.92 | 1.16 | 4.7 | 277 | 6.7 | 10 | 20 | LWLock:WALWrite 78% | 8.5 | 0 | 0 |
| node-jsonv2 | webhook | ts | 50 | 0 | 12 | 185 | 0 | 0.02 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 1.6 | 0 | 0 |
| node-jsonv2 | webhook | go | 50 | 0 | 0.8 | 170 | 0 | 0.01 | 0.02 | 0 | 0 | 0 | 0 | 0 | 20 |  | 0 | 0 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-jsonv2 | list | ts | 50 | 0.25 | 44 | 57 | 3,384 | 3,625 | 14.8 | 7.9 | 105,676 |  |
| node-jsonv2 | list | raw | 50 | 0.27 | 41 | 50 | 4,330 | 4,789 | 130.3 | 10.4 | 138,250 |  |
| node-jsonv2 | list | go | 50 | 0.36 | 85 | 96 | 6,201 | 7,694 | 24.9 | 15.6 | 209,494 |  |
| node-jsonv2 | create | ts | 50 | 0.35 | 51 | 59 | 3,899 | 4,004 | 21.6 | 0.6 | 118,385 |  |
| node-jsonv2 | create | go | 50 | 0.36 | 79 | 88 | 9,260 | 9,681 | 18.3 | 1.5 | 285,183 |  |
| node-jsonv2 | webhook | ts | 50 | 0.11 | 18 | 36 | 1,858 | 1,992 | 195.1 | 0.2 | 57,992 |  |
| node-jsonv2 | webhook | go | 50 | 0.23 | 84 | 89 | 4,515 | 4,705 | 23.8 | 0.6 | 138,055 |  |

## Server lifecycle

| mode | DB RTT ms | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-jsonv2 | 0.34 | 309 | 3.9 | 423.7 | 2.9 | 120 | 13 | 0 | 525 | 47 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
