# Benchmark summary

Modes: `node` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node | hello | ts | 50 | 9,727 | 1× | 4.68 | 6.43 | 9.07 | 12.54 | 53.26 | 1× | 0.5 | 100 | 0 |  |
| node | hello | go | 50 | 23,932 | 2.46× | 1.92 | 2.77 | 4.34 | 5.71 | 29.3 | 2.09× | 0.6 | 100 | 0 |  |
| node | get-item | ts | 50 | 6,222 | 1× | 7.48 | 9.37 | 18.01 | 24.15 | 65.67 | 1× | 1.1 | 100 | 0 |  |
| node | get-item | raw | 50 | 7,532 | 1.21× | 6.13 | 8.07 | 15.6 | 19.61 | 59.81 | 1.15× | 1.8 | 100 | 0 |  |
| node | get-item | go | 50 | 15,585 | 2.5× | 3 | 4.35 | 6.33 | 8.05 | 23.97 | 2.85× | 3.3 | 100 | 0 |  |
| node | list | ts | 50 | 2,996 | 1× | 16.34 | 19.95 | 28.93 | 49.94 | 108.49 | 1× | 7.6 | 100 | 0 |  |
| node | list | raw | 50 | 3,721 | 1.24× | 12.54 | 16.62 | 24.32 | 35.62 | 66.49 | 1.19× | 6.6 | 100 | 0 |  |
| node | list | go | 50 | 5,800 | 1.94× | 7.64 | 12.15 | 18 | 24.69 | 122.52 | 1.61× | 5.2 | 100 | 0 |  |
| node | create | ts | 50 | 4,091 | 1× | 11.77 | 15.39 | 22.2 | 28.36 | 98.91 | 1× | 6.1 | 100 | 0 |  |
| node | create | go | 50 | 10,174 | 2.49× | 4.79 | 6.01 | 8.38 | 14.54 | 19.04 | 2.65× | 4.2 | 100 | 0 |  |
| node | update | ts | 50 | 3,659 | 1× | 12.77 | 16.78 | 32.47 | 55.85 | 114.52 | 1× | 1.9 | 100 | 0 |  |
| node | update | go | 50 | 9,781 | 2.67× | 4.92 | 6.55 | 9.42 | 14.92 | 36.09 | 3.45× | 10.4 | 100 | 0 |  |
| node | report | ts | 1 | 67 | 1× | 13.33 | 19.52 | 29.99 | 51.55 | 70.47 | 1× | 8.5 | 100 | 0 |  |
| node | report | raw | 1 | 113 | 1.69× | 8.77 | 11.51 | 16.99 | 24.68 | 33.12 | 1.77× | 5 | 100 | 0 |  |
| node | report | go | 1 | 124 | 1.85× | 8.09 | 9.5 | 11.22 | 16.08 | 46.94 | 2.67× | 2.9 | 100 | 0 |  |
| node | report | ts | 50 | 88 | 1× | 568.27 | 653.53 | 679.66 | 691.14 | 1,040.73 | 1× | 8.5 | 100 | 0 |  |
| node | report | raw | 50 | 143 | 1.63× | 358.09 | 401.88 | 503.86 | 584.3 | 810.75 | 1.35× | 4.8 | 100 | 0 |  |
| node | report | go | 50 | 191 | 2.17× | 268.68 | 302.73 | 377.08 | 395.52 | 701.43 | 1.8× | 2.4 | 100 | 0 |  |
| node | webhook | ts | 50 | 2,003 | 1× | 24.24 | 28.01 | 33.73 | 91.37 | 298.5 | 1× | 1.4 | 100 | 0 |  |
| node | webhook | go | 50 | 3,683 | 1.84× | 6.94 | 32.45 | 65.93 | 102.51 | 177.55 | 0.51× | 5.8 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node | hello | ts | 50 | 0.15 | 0.16 | 6,533 | 1.49 | 1.55 | 0 | 0 | 0 | 507 | 23 | 0 |
| node | hello | go | 50 | 0.08 | 0.09 | 12,029 | 1.26 | 1.33 | 0.74 | 0.78 | 0 | 507 | 23 | 0 |
| node | get-item | ts | 50 | 0.24 | 0.45 | 4,180 | 1.48 | 1.58 | 0 | 0 | 0 | 580 | 27 | 0 |
| node | get-item | raw | 50 | 0.2 | 0.4 | 4,935 | 1.51 | 1.6 | 0 | 0 | 0 | 544 | 26 | 0 |
| node | get-item | go | 50 | 0.17 | 0.4 | 5,899 | 1.18 | 1.24 | 1.46 | 1.52 | 0 | 579 | 27 | 0 |
| node | list | ts | 50 | 0.48 | 1.16 | 2,068 | 1.45 | 1.56 | 0 | 0 | 0 | 561 | 29 | 0 |
| node | list | raw | 50 | 0.39 | 0.87 | 2,573 | 1.44 | 1.6 | 0 | 0 | 0 | 561 | 28 | 0 |
| node | list | go | 50 | 0.62 | 1.15 | 1,615 | 1.57 | 1.9 | 2.08 | 2.46 | 0 | 561 | 29 | 0 |
| node | create | ts | 50 | 0.33 | 0.98 | 3,024 | 1.35 | 1.45 | 0 | 0 | 0 | 570 | 27 | 0 |
| node | create | go | 50 | 0.23 | 0.63 | 4,339 | 1.1 | 1.2 | 1.23 | 1.31 | 0 | 569 | 27 | 0 |
| node | update | ts | 50 | 0.37 | 1.03 | 2,729 | 1.34 | 1.46 | 0 | 0 | 0 | 570 | 27 | 0 |
| node | update | go | 50 | 0.24 | 0.65 | 4,161 | 1.11 | 1.22 | 1.23 | 1.31 | 0 | 570 | 27 | 0 |
| node | report | ts | 1 | 12.86 | 37.59 | 78 | 0.86 | 1 | 0 | 0 | 0 | 524 | 50 | 0 |
| node | report | raw | 1 | 7.29 | 29.42 | 137 | 0.82 | 0.94 | 0 | 0 | 0 | 328 | 28 | 0 |
| node | report | go | 1 | 8.15 | 30.54 | 123 | 0.05 | 0.14 | 0.96 | 1.02 | 0 | 330 | 31 | 0 |
| node | report | ts | 50 | 13.94 | 33.99 | 72 | 1.21 | 1.35 | 0 | 0 | 0 | 603 | 31 | 0 |
| node | report | raw | 50 | 8.59 | 29.16 | 116 | 1.23 | 1.33 | 0 | 0 | 0 | 609 | 29 | 0 |
| node | report | go | 50 | 10.05 | 35.7 | 99 | 0.11 | 0.22 | 1.77 | 2.08 | 0 | 578 | 48 | 0 |
| node | webhook | ts | 50 | 0.6 | 0.61 | 1,674 | 1.19 | 1.45 | 0 | 0 | 0 | 687 | 51 | 0 |
| node | webhook | go | 50 | 2.26 | 2.26 | 443 | 0.98 | 1.18 | 7.33 | 7.49 | 0 | 699 | 51 | 0 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node | hello | ts | 50 | 0 | 0.3 | 68 | 0 | 0 | 0.01 | 0 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 0 |
| node | hello | go | 50 | 0 | 14.3 | 69 | 0 | 0 | 0.01 | 0 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 17 |
| node | get-item | ts | 50 | 22 | 44 | 106 | 0.04 | 0.21 | 0.86 | 0.47 | 4.7 | 0 | 0.1 | 1 | 20 | CPU 67% | 3.6 | 1 | 0 |
| node | get-item | raw | 50 | 16 | 18.5 | 106 | 0.02 | 0.2 | 0.93 | 0.56 | 3.1 | 0 | 0.1 | 1 | 20 | Client:ClientRead 67% | 2.9 | 1 | 0 |
| node | get-item | go | 50 | 51 | 56.2 | 106 | 0.03 | 0.23 | 2.16 | 1.45 | 7 | 0 | 0.1 | 1 | 20 | CPU 44% | 2.9 | 1 | 0 |
| node | list | ts | 50 | 46 | 72.4 | 109 | 0.17 | 0.68 | 1.29 | 0.74 | 25.7 | 0 | 4 | 10 | 20 | Client:ClientRead 86% | 14.5 | 668 | 0 |
| node | list | raw | 50 | 59 | 65.9 | 109 | 0.16 | 0.48 | 1.15 | 0.65 | 29 | 0 | 0.18 | 3 | 20 | CPU 83% | 12.7 | 585 | 0 |
| node | list | go | 50 | 116 | 159 | 110 | 0.2 | 0.53 | 2.15 | 1.05 | 38.7 | 0 | 1.1 | 5 | 20 | CPU 88% | 12.8 | 591 | 0 |
| node | create | ts | 50 | 54 | 76.9 | 160 | 0.13 | 0.64 | 1.86 | 0.77 | 4.4 | 158 | 7.1 | 10 | 20 | Client:ClientRead 62% | 10.4 | 0 | 1 |
| node | create | go | 50 | 91 | 111.2 | 174 | 0.09 | 0.4 | 2.89 | 1.14 | 4.9 | 293 | 6.9 | 10 | 20 | LWLock:WALWrite 76% | 8.4 | 0 | 0 |
| node | update | ts | 50 | 53 | 69.4 | 182 | 0.15 | 0.66 | 1.72 | 0.69 | 4.2 | 130 | 5.8 | 10 | 20 | Client:ClientRead 72% | 10 | 1 | 458 |
| node | update | go | 50 | 88 | 99.6 | 182 | 0.09 | 0.41 | 2.84 | 1.12 | 4 | 240 | 6.3 | 10 | 20 | LWLock:WALWrite 68% | 7.3 | 1 | 0 |
| node | report | ts | 1 | 36 | 85 | 183 | 5.42 | 24.74 | 0.83 | 0.83 | 55 | 0 | 0.5 | 1 | 20 | CPU 100% | 1,311.4 | 22,455 | 0 |
| node | report | raw | 1 | 54 | 58.4 | 183 | 5 | 22.14 | 1.22 | 1.27 | 81.5 | 0 | 0.6 | 1 | 20 | CPU 100% | 1,131.3 | 19,372 | 0 |
| node | report | go | 1 | 58 | 64.9 | 183 | 4.64 | 22.39 | 1.34 | 1.42 | 101.9 | 0 | 0.4 | 1 | 20 | CPU 100% | 1,165.9 | 19,963 | 0 |
| node | report | ts | 50 | 59 | 86.5 | 210 | 6.77 | 19.96 | 0.94 | 0.82 | 60.5 | 0 | 1.7 | 10 | 20 | CPU 100% | 1,196.4 | 20,415 | 0 |
| node | report | raw | 50 | 83 | 112.5 | 208 | 5.86 | 20.57 | 1.49 | 1.44 | 109.5 | 0 | 1 | 10 | 20 | CPU 100% | 1,174.9 | 20,161 | 0 |
| node | report | go | 50 | 114 | 132.6 | 189 | 5.94 | 25.65 | 2.36 | 2.5 | 149.9 | 0 | 1.1 | 3 | 20 | CPU 100% | 1,162.6 | 19,907 | 0 |
| node | webhook | ts | 50 | 0 | 0.2 | 183 | 0 | 0.01 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 0.3 | 5 | 0 |
| node | webhook | go | 50 | 0 | 0.5 | 183 | 0 | 0.01 | 0.01 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 0 | 0 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node | hello | ts | 50 | 0.45 | 27 | 41 | 9,655 | 9,770 | 19.9 | 0.5 | 291,703 |  |
| node | hello | go | 50 | 0.38 | 34 | 40 | 23,779 | 24,111 | 13.2 | 0.7 | 718,419 |  |
| node | get-item | ts | 50 | 0.34 | 40 | 54 | 6,093 | 6,254 | 35.3 | 1.1 | 185,777 |  |
| node | get-item | raw | 50 | 0.41 | 44 | 51 | 7,283 | 7,599 | 37.3 | 1.4 | 224,268 |  |
| node | get-item | go | 50 | 0.49 | 79 | 88 | 14,628 | 15,806 | 14.3 | 3.1 | 460,391 |  |
| node | list | ts | 50 | 0.24 | 47 | 62 | 2,582 | 3,089 | 22.9 | 6.6 | 86,753 |  |
| node | list | raw | 50 | 0.24 | 46 | 58 | 3,603 | 4,188 | 110 | 8.3 | 115,209 |  |
| node | list | go | 50 | 0.35 | 85 | 95 | 5,770 | 6,444 | 34.3 | 12.9 | 180,316 |  |
| node | create | ts | 50 | 0.33 | 54 | 63 | 3,692 | 4,286 | 20.8 | 0.6 | 120,801 |  |
| node | create | go | 50 | 0.36 | 80 | 87 | 9,349 | 10,273 | 16.4 | 1.6 | 298,117 |  |
| node | update | ts | 50 | 0.31 | 52 | 87 | 3,532 | 3,694 | 27.1 | 0.5 | 109,011 |  |
| node | update | go | 50 | 0.36 | 80 | 93 | 7,826 | 9,922 | 18 | 1.5 | 275,441 |  |
| node | report | ts | 1 | 0.01 | 45 | 81 | 67 | 80 |  | 0 | 2,134 |  |
| node | report | raw | 1 | 0.01 | 45 | 73 | 103 | 115 |  | 0.1 | 3,311 |  |
| node | report | go | 1 | 0.01 | 47 | 75 | 121 | 130 |  | 0.1 | 3,748 |  |
| node | report | ts | 50 | 0.01 | 43 | 87 | 79 | 98 |  | 0.1 | 2,700 |  |
| node | report | raw | 50 | 0.01 | 51 | 79 | 133 | 149 |  | 0.1 | 4,351 |  |
| node | report | go | 50 | 0.02 | 78 | 97 | 182 | 192 |  | 0.1 | 5,810 |  |
| node | webhook | ts | 50 | 0.12 | 20 | 27 | 1,947 | 2,009 | 100.6 | 0.3 | 59,671 |  |
| node | webhook | go | 50 | 0.17 | 92 | 97 | 3,448 | 3,970 | 21.3 | 0.5 | 111,147 |  |

## Server lifecycle

| mode | DB RTT ms | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| node |  | 307 | 4.4 | 433.5 | 3.1 | 120 | 13 | 0 | 466 | 50 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
