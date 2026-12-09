# Benchmark summary

Modes: `cluster-w10` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cluster-w10 | hello | ts | 50 | 16,148 | 1× | 2.16 | 5.91 | 14.73 | 29.6 | 133.89 | 1× | 11.4 | 100 | 0 |  |
| cluster-w10 | get-item | ts | 50 | 7,478 | 1× | 4.49 | 12.08 | 41.82 | 74.47 | 174.24 | 1× | 5.3 | 100 | 0 |  |
| cluster-w10 | get-item | raw | 50 | 8,443 | 1.13× | 3.75 | 10.6 | 42.6 | 74.17 | 158.94 | 0.98× | 3.5 | 100 | 0 |  |
| cluster-w10 | list | ts | 50 | 4,124 | 1× | 8.89 | 18.93 | 68.19 | 131.45 | 225.87 | 1× | 7.9 | 100 | 0 |  |
| cluster-w10 | list | raw | 50 | 5,923 | 1.44× | 5.7 | 13.83 | 59.69 | 126.14 | 135.39 | 1.14× | 0.5 | 100 | 0 |  |
| cluster-w10 | create | ts | 50 | 4,687 | 1× | 10.11 | 14.88 | 24.91 | 48.43 | 129.9 | 1× | 2 | 100 | 0 |  |
| cluster-w10 | update | ts | 50 | 4,333 | 1× | 10.93 | 15.56 | 28.17 | 52.4 | 112.53 | 1× | 4.4 | 100 | 0 |  |
| cluster-w10 | report | ts | 1 | 81 | 1× | 12.46 | 13.88 | 16.1 | 27.78 | 30.62 | 1× | 3 | 100 | 0 |  |
| cluster-w10 | report | raw | 1 | 111 | 1.37× | 9.06 | 10.22 | 11.41 | 16.61 | 25.73 | 1.41× | 3.3 | 100 | 0 |  |
| cluster-w10 | report | ts | 50 | 165 | 1× | 224.15 | 525.26 | 890.55 | 1,354.38 | 2,712.69 | 1× | 5.2 | 100 | 0 |  |
| cluster-w10 | report | raw | 50 | 184 | 1.12× | 251.74 | 404.66 | 494.14 | 555.43 | 751.19 | 1.8× | 2.1 | 100 | 0 |  |
| cluster-w10 | webhook | ts | 50 | 3,904 | 1× | 11.11 | 20.85 | 35.74 | 64.92 | 139.99 | 1× | 3.4 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cluster-w10 | hello | ts | 50 | 0.49 | 0.49 | 2,057 | 7.82 | 8.83 | 0 | 0 | 0 | 3,219 | 0 | 0 |
| cluster-w10 | get-item | ts | 50 | 0.84 | 1.11 | 1,191 | 6.3 | 7.91 | 0 | 0 | 0 | 3,191 | 0 | 0 |
| cluster-w10 | get-item | raw | 50 | 0.71 | 0.94 | 1,403 | 6.12 | 6.95 | 0 | 0 | 0 | 3,316 | 0 | 0 |
| cluster-w10 | list | ts | 50 | 1.43 | 2 | 700 | 5.87 | 8.56 | 0 | 0 | 0 | 3,257 | 0 | 0 |
| cluster-w10 | list | raw | 50 | 0.97 | 1.42 | 1,027 | 5.78 | 6.84 | 0 | 0 | 0 | 3,262 | 0 | 0 |
| cluster-w10 | create | ts | 50 | 1.23 | 1.77 | 816 | 5.79 | 6.57 | 0 | 0 | 0 | 3,279 | 0 | 0 |
| cluster-w10 | update | ts | 50 | 1.33 | 1.9 | 754 | 5.73 | 6.53 | 0 | 0 | 0 | 3,193 | 0 | 0 |
| cluster-w10 | report | ts | 1 | 10.69 | 30.92 | 94 | 0.86 | 1.02 | 0 | 0 | 0 | 2,860 | 0 | 0 |
| cluster-w10 | report | raw | 1 | 7.44 | 28.73 | 134 | 0.82 | 0.92 | 0 | 0 | 0 | 2,357 | 0 | 0 |
| cluster-w10 | report | ts | 50 | 26.01 | 52.21 | 38 | 4.29 | 5.27 | 0 | 0 | 0 | 3,161 | 0 | 0 |
| cluster-w10 | report | raw | 50 | 13.84 | 41.06 | 72 | 2.55 | 2.86 | 0 | 0 | 0 | 3,093 | 0 | 0 |
| cluster-w10 | webhook | ts | 50 | 2.2 | 2.22 | 454 | 8.59 | 9.22 | 0 | 0 | 0 | 3,250 | 0 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cluster-w10 | hello | ts | 50 | 1 | 27.4 | 69 | 0 | 0 | 0.04 | 0.01 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 17 |
| cluster-w10 | get-item | ts | 50 | 44 | 54.4 | 88 | 0.06 | 0.27 | 1.32 | 0.67 | 5.4 | 0 | 0.3 | 2 | 10 | Client:ClientRead 44% | 3 | 1 | 0 |
| cluster-w10 | get-item | raw | 50 | 28 | 31.1 | 88 | 0.03 | 0.23 | 1.17 | 0.74 | 3.4 | 0 | 0 | 1 | 10 | Client:ClientRead 33% | 3 | 1 | 0 |
| cluster-w10 | list | ts | 50 | 91 | 129.8 | 90 | 0.23 | 0.58 | 1.65 | 0.72 | 32.7 | 0 | 9.2 | 10 | 10 | Client:ClientRead 93% | 13.4 | 619 | 0 |
| cluster-w10 | list | raw | 50 | 120 | 174.4 | 90 | 0.21 | 0.44 | 1.78 | 0.84 | 45.3 | 0 | 1.6 | 5 | 10 | CPU 85% | 12.6 | 583 | 0 |
| cluster-w10 | create | ts | 50 | 72 | 118.3 | 111 | 0.16 | 0.55 | 1.86 | 0.64 | 4.5 | 147 | 9.8 | 10 | 10 | LWLock:WALWrite 44% | 8.4 | 0 | 1 |
| cluster-w10 | update | ts | 50 | 74 | 86.5 | 114 | 0.17 | 0.57 | 1.86 | 0.61 | 4.2 | 123 | 9.8 | 10 | 10 | LWLock:WALWrite 50% | 8.4 | 1 | 0 |
| cluster-w10 | report | ts | 1 | 35 | 96 | 114 | 4.29 | 20.25 | 0.8 | 0.83 | 62.1 | 0 | 0.7 | 1 | 10 | CPU 100% | 1,109.1 | 21,257 | 0 |
| cluster-w10 | report | raw | 1 | 48 | 52.6 | 115 | 4.38 | 21.32 | 1.14 | 1.21 | 82.6 | 0 | 0.6 | 1 | 10 | CPU 100% | 1,015.6 | 19,493 | 0 |
| cluster-w10 | report | ts | 50 | 127 | 173.1 | 146 | 7.72 | 26.2 | 2.29 | 2.04 | 128.2 | 0 | 2.8 | 9 | 10 | CPU 55% | 1,052.8 | 20,206 | 0 |
| cluster-w10 | report | raw | 50 | 122 | 143 | 147 | 6.56 | 27.21 | 2.46 | 2.58 | 144.5 | 0 | 2.18 | 5 | 10 | CPU 51% | 1,024.9 | 19,672 | 0 |
| cluster-w10 | webhook | ts | 50 | 0 | 2.9 | 115 | 0 | 0.01 | 0.04 | 0.01 | 0 | 0 | 0 | 0 | 10 |  | 1 | 20 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cluster-w10 | hello | ts | 50 | 1.03 | 99 | 100 | 12,558 | 16,173 | 22.7 | 0.8 | 449,136 |  |
| cluster-w10 | get-item | ts | 50 | 0.59 | 99 | 100 | 6,787 | 7,696 | 22.6 | 1.4 | 219,774 |  |
| cluster-w10 | get-item | raw | 50 | 0.69 | 99 | 100 | 8,325 | 9,014 | 24.1 | 1.5 | 258,014 |  |
| cluster-w10 | list | ts | 50 | 0.38 | 99 | 100 | 3,601 | 4,366 | 28.2 | 9.1 | 121,037 |  |
| cluster-w10 | list | raw | 50 | 0.5 | 99 | 100 | 5,877 | 5,949 | 25 | 13.1 | 177,618 |  |
| cluster-w10 | create | ts | 50 | 0.44 | 95 | 100 | 4,525 | 4,741 | 19.3 | 0.7 | 139,669 |  |
| cluster-w10 | update | ts | 50 | 0.41 | 97 | 100 | 4,008 | 4,457 | 22 | 0.6 | 128,123 |  |
| cluster-w10 | report | ts | 1 | 0.01 | 31 | 45 | 76 | 82 |  | 0.1 | 2,387 |  |
| cluster-w10 | report | raw | 1 | 0.01 | 39 | 53 | 104 | 113 |  | 0.1 | 3,273 |  |
| cluster-w10 | report | ts | 50 | 0.02 | 94 | 100 | 148 | 167 |  | 0.1 | 4,956 |  |
| cluster-w10 | report | raw | 50 | 0.02 | 85 | 97 | 183 | 192 |  | 0.1 | 5,724 |  |
| cluster-w10 | webhook | ts | 50 | 0.37 | 99 | 100 | 3,754 | 4,078 | 28.6 | 0.5 | 117,502 |  |

## Server lifecycle

| mode | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cluster-w10 | 557 | 14.6 |  |  | 1,163 | 0 | 0 | 3,190 | 0 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
