# Benchmark summary

Modes: `node-dblat2ms` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms | get-item | ts | 50 | 5,981 | 1× | 8.03 | 10.14 | 17.93 | 31.76 | 41.91 | 1× | 4.2 | 100 | 0 |  |
| node-dblat2ms | get-item | raw | 50 | 7,225 | 1.21× | 6.58 | 8.6 | 13.32 | 17.41 | 29.33 | 1.35× | 2.6 | 100 | 0 |  |
| node-dblat2ms | get-item | go | 50 | 2,919 | 0.49× | 17.2 | 18.63 | 21.47 | 24.25 | 26.75 | 0.84× | 0.5 | 100 | 0 |  |
| node-dblat2ms | list | ts | 50 | 3,505 | 1× | 14.04 | 16.24 | 22.1 | 24.64 | 28.94 | 1× | 1.2 | 100 | 0 |  |
| node-dblat2ms | list | raw | 50 | 4,788 | 1.37× | 9.98 | 11.77 | 17.47 | 20.41 | 24.18 | 1.27× | 0.6 | 100 | 0 |  |
| node-dblat2ms | list | go | 50 | 2,809 | 0.8× | 17.8 | 20.12 | 23.91 | 26.44 | 38.58 | 0.92× | 0.7 | 100 | 0 |  |
| node-dblat2ms | create | ts | 50 | 2,428 | 1× | 20.83 | 22.58 | 24.43 | 34.41 | 39.72 | 1× | 0.6 | 100 | 0 |  |
| node-dblat2ms | create | go | 50 | 2,451 | 1.01× | 20.15 | 23.84 | 26.83 | 38.07 | 44.52 | 0.91× | 1.1 | 100 | 0 |  |
| node-dblat2ms | update | ts | 50 | 2,447 | 1× | 20.77 | 22.6 | 24.39 | 30.1 | 45.69 | 1× | 0.6 | 100 | 0 |  |
| node-dblat2ms | update | go | 50 | 2,465 | 1.01× | 20.19 | 23.31 | 26.11 | 28.73 | 40.2 | 0.93× | 0.5 | 100 | 0 |  |
| node-dblat2ms | report | ts | 1 | 77 | 1× | 12.75 | 13.46 | 16.75 | 31.73 | 33.65 | 1× | 0.3 | 100 | 0 |  |
| node-dblat2ms | report | raw | 1 | 111 | 1.44× | 8.83 | 9.88 | 11.69 | 17.07 | 27.39 | 1.43× | 1.1 | 100 | 0 |  |
| node-dblat2ms | report | go | 1 | 119 | 1.55× | 7.9 | 9.33 | 10.39 | 15.19 | 29.55 | 1.61× | 2.9 | 100 | 0 |  |
| node-dblat2ms | report | ts | 50 | 100 | 1× | 500.97 | 509.15 | 542.38 | 545.34 | 575.48 | 1× | 1.8 | 100 | 0 |  |
| node-dblat2ms | report | raw | 50 | 168 | 1.68× | 300.07 | 320.37 | 351.8 | 473.32 | 533.14 | 1.54× | 6.6 | 100 | 0 |  |
| node-dblat2ms | report | go | 50 | 220 | 2.2× | 232.69 | 259.23 | 266.86 | 271.2 | 327.81 | 2.03× | 13.3 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms | get-item | ts | 50 | 0.24 | 0.49 | 4,159 | 1.44 | 1.63 | 0 | 0 | 0 | 498 | 26 | 0 |
| node-dblat2ms | get-item | raw | 50 | 0.2 | 0.43 | 4,893 | 1.47 | 1.56 | 0 | 0 | 0 | 497 | 26 | 0 |
| node-dblat2ms | get-item | go | 50 | 0.33 | 0.73 | 3,046 | 0.55 | 0.68 | 0.4 | 0.43 | 0 | 497 | 26 | 0 |
| node-dblat2ms | list | ts | 50 | 0.38 | 0.82 | 2,601 | 1.36 | 1.44 | 0 | 0 | 0 | 531 | 28 | 0 |
| node-dblat2ms | list | raw | 50 | 0.32 | 0.72 | 3,125 | 1.53 | 1.62 | 0 | 0 | 0 | 540 | 28 | 0 |
| node-dblat2ms | list | go | 50 | 0.64 | 1.37 | 1,563 | 0.8 | 0.96 | 0.98 | 1.1 | 0 | 541 | 28 | 0 |
| node-dblat2ms | create | ts | 50 | 0.36 | 1.17 | 2,765 | 0.88 | 1.02 | 0 | 0 | 0 | 555 | 27 | 0 |
| node-dblat2ms | create | go | 50 | 0.39 | 0.96 | 2,591 | 0.54 | 0.65 | 0.4 | 0.46 | 0 | 555 | 27 | 0 |
| node-dblat2ms | update | ts | 50 | 0.36 | 1.15 | 2,799 | 0.88 | 1.03 | 0 | 0 | 0 | 552 | 25 | 0 |
| node-dblat2ms | update | go | 50 | 0.39 | 0.96 | 2,546 | 0.56 | 0.65 | 0.41 | 0.46 | 0 | 552 | 26 | 0 |
| node-dblat2ms | report | ts | 1 | 9.37 | 27.08 | 107 | 0.72 | 0.91 | 0 | 0 | 0 | 589 | 46 | 0 |
| node-dblat2ms | report | raw | 1 | 6.64 | 23.36 | 151 | 0.73 | 0.8 | 0 | 0 | 0 | 590 | 39 | 0 |
| node-dblat2ms | report | go | 1 | 6.93 | 23.27 | 144 | 0.04 | 0.12 | 0.79 | 0.82 | 0 | 576 | 36 | 0 |
| node-dblat2ms | report | ts | 50 | 12.07 | 29.2 | 83 | 1.2 | 1.28 | 0 | 0 | 0 | 617 | 36 | 0 |
| node-dblat2ms | report | raw | 50 | 6.77 | 23.66 | 148 | 1.13 | 1.23 | 0 | 0 | 0 | 624 | 35 | 0 |
| node-dblat2ms | report | go | 50 | 9.5 | 32.85 | 105 | 0.11 | 0.22 | 1.99 | 2.23 | 0 | 604 | 46 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms | get-item | ts | 50 | 20 | 22.4 | 105 | 0.03 | 0.25 | 0.94 | 0.52 | 4.6 | 0 | 0.1 | 1 | 20 | CPU 67% | 2.9 | 1 | 0 |
| node-dblat2ms | get-item | raw | 50 | 13 | 14.2 | 105 | 0.02 | 0.23 | 1.02 | 0.62 | 3 | 0 | 0.1 | 1 | 20 | CPU 56% | 3 | 1 | 0 |
| node-dblat2ms | get-item | go | 50 | 17 | 32 | 105 | 0.06 | 0.4 | 0.67 | 0.49 | 1.3 | 0 | 0 | 0 | 20 |  | 3.6 | 1 | 14 |
| node-dblat2ms | list | ts | 50 | 41 | 76.8 | 109 | 0.12 | 0.43 | 0.95 | 0.55 | 29.6 | 0 | 10 | 10 | 20 | Client:ClientRead 94% | 12.9 | 597 | 0 |
| node-dblat2ms | list | raw | 50 | 51 | 56.9 | 109 | 0.11 | 0.4 | 1.18 | 0.7 | 35.2 | 0 | 0.3 | 2 | 20 | CPU 67% | 12.7 | 586 | 0 |
| node-dblat2ms | list | go | 50 | 70 | 77.9 | 109 | 0.25 | 0.73 | 1.29 | 0.72 | 19.2 | 0 | 1.8 | 5 | 20 | CPU 85% | 13.9 | 640 | 0 |
| node-dblat2ms | create | ts | 50 | 47 | 51.8 | 129 | 0.2 | 0.8 | 1.3 | 0.64 | 2.3 | 63 | 10 | 10 | 20 | Client:ClientRead 53% | 8.9 | 0 | 0 |
| node-dblat2ms | create | go | 50 | 35 | 40.9 | 133 | 0.14 | 0.57 | 0.99 | 0.41 | 1.7 | 71 | 3.2 | 10 | 20 | LWLock:WALWrite 73% | 8.6 | 0 | 1 |
| node-dblat2ms | update | ts | 50 | 52 | 69.4 | 139 | 0.21 | 0.8 | 1.35 | 0.62 | 2.2 | 68 | 10 | 10 | 20 | Client:ClientRead 54% | 9 | 1 | 458 |
| node-dblat2ms | update | go | 50 | 35 | 39.6 | 140 | 0.14 | 0.57 | 1 | 0.41 | 1.7 | 60 | 3.3 | 10 | 20 | LWLock:WALWrite 83% | 8.5 | 1 | 0 |
| node-dblat2ms | report | ts | 1 | 30 | 132.4 | 144 | 3.83 | 17.71 | 0.72 | 0.65 | 61.1 | 0 | 0.5 | 1 | 20 | CPU 100% | 1,341.2 | 24,186 | 0 |
| node-dblat2ms | report | raw | 1 | 38 | 46.7 | 140 | 3.41 | 16.73 | 0.96 | 0.89 | 81.6 | 0 | 0.6 | 1 | 20 | CPU 100% | 1,081.2 | 19,477 | 0 |
| node-dblat2ms | report | go | 1 | 40 | 46.2 | 140 | 3.21 | 16.34 | 1.03 | 1 | 92 | 0 | 0.4 | 1 | 20 | CPU 100% | 1,099.2 | 19,823 | 0 |
| node-dblat2ms | report | ts | 50 | 61 | 94.6 | 170 | 6.12 | 17.13 | 0.98 | 0.74 | 79.9 | 0 | 0 | 10 | 20 | CPU 33% | 1,188.4 | 21,430 | 0 |
| node-dblat2ms | report | raw | 50 | 88 | 118.9 | 172 | 5.37 | 16.89 | 1.51 | 1.32 | 119.5 | 0 | 1.3 | 10 | 20 | CPU 100% | 1,067.5 | 19,310 | 0 |
| node-dblat2ms | report | go | 50 | 126 | 142.9 | 147 | 5.61 | 23.35 | 2.54 | 2.61 | 179.6 | 0 | 1.2 | 6 | 20 | CPU 98% | 1,085.2 | 19,528 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms | get-item | ts | 50 | 0.36 | 39 | 61 | 5,480 | 6,006 | 24 | 1.1 | 174,794 |  |
| node-dblat2ms | get-item | raw | 50 | 0.46 | 42 | 49 | 6,930 | 7,385 | 17.6 | 1.3 | 215,536 |  |
| node-dblat2ms | get-item | go | 50 | 0.11 | 27 | 31 | 2,905 | 2,939 | 19.1 | 0.6 | 87,789 |  |
| node-dblat2ms | list | ts | 50 | 0.2 | 35 | 43 | 3,446 | 3,548 | 14.8 | 7.8 | 105,137 |  |
| node-dblat2ms | list | raw | 50 | 0.28 | 41 | 56 | 4,762 | 4,836 | 192.7 | 10.6 | 144,026 |  |
| node-dblat2ms | list | go | 50 | 0.15 | 46 | 51 | 2,767 | 2,811 | 18.1 | 6.2 | 84,041 |  |
| node-dblat2ms | create | ts | 50 | 0.16 | 35 | 43 | 2,407 | 2,445 | 14.3 | 0.4 | 72,937 |  |
| node-dblat2ms | create | go | 50 | 0.11 | 30 | 35 | 2,416 | 2,483 | 18.7 | 0.4 | 73,662 |  |
| node-dblat2ms | update | ts | 50 | 0.15 | 35 | 44 | 2,435 | 2,468 | 15.7 | 0.4 | 73,660 |  |
| node-dblat2ms | update | go | 50 | 0.11 | 30 | 39 | 2,461 | 2,489 | 18.1 | 0.4 | 74,301 |  |
| node-dblat2ms | report | ts | 1 | 0.01 | 26 | 42 | 77 | 78 |  | 0.1 | 2,322 |  |
| node-dblat2ms | report | raw | 1 | 0.01 | 30 | 35 | 109 | 112 |  | 0.1 | 3,325 |  |
| node-dblat2ms | report | go | 1 | 0.01 | 32 | 38 | 117 | 125 |  | 0.1 | 3,609 |  |
| node-dblat2ms | report | ts | 50 | 0.01 | 33 | 82 | 97 | 102 |  | 0.1 | 3,050 |  |
| node-dblat2ms | report | raw | 50 | 0.01 | 43 | 54 | 146 | 169 |  | 0.1 | 4,927 |  |
| node-dblat2ms | report | go | 50 | 0.02 | 78 | 82 | 191 | 264 |  | 0.2 | 6,902 |  |

## Server lifecycle

| mode | DB RTT ms | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node-dblat2ms | 3.33 | 301 | 3 | 9.8 | 1 | 119 | 12 | 0 | 580 | 45 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
