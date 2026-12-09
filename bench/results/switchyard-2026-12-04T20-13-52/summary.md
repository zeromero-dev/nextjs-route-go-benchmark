# Benchmark summary

Modes: `switchyard` (10s × 3 runs). Medians across runs unless noted.

## Throughput & latency

`vs ts` = req/s ÷ Drizzle TS at the same concurrency. `p99 gain` = TS p99 ÷ this p99. `run CV` = req/s spread across runs. `DB bound` = Postgres container averaged ≥170% of its 200% cap.

| mode | scenario | impl | conc | req/s | vs ts | p50 ms | p90 ms | p99 ms | p99.9 ms | max ms | p99 gain | run CV % | ok % | errors | DB bound |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| switchyard | hello | ts | 50 | 7,816 | 1× | 5.77 | 8.13 | 11.97 | 14.41 | 95.11 | 1× | 3.5 | 100 | 0 |  |
| switchyard | hello | go | 50 | 38,884 | 4.97× | 1.11 | 2.32 | 3.78 | 5.18 | 11.17 | 3.17× | 1.1 | 100 | 0 |  |
| switchyard | get-item | ts | 50 | 4,760 | 1× | 10.13 | 12.61 | 21.49 | 26.48 | 98.44 | 1× | 1 | 100 | 0 |  |
| switchyard | get-item | raw | 50 | 5,519 | 1.16× | 8.73 | 10.99 | 19.31 | 23.59 | 57.87 | 1.11× | 4.6 | 100 | 0 |  |
| switchyard | get-item | go | 50 | 17,999 | 3.78× | 2.78 | 3.37 | 4.11 | 6.03 | 17.19 | 5.23× | 3.1 | 100 | 0 |  |
| switchyard | list | ts | 50 | 2,762 | 1× | 17.92 | 21.42 | 28.65 | 39.79 | 169.07 | 1× | 2.9 | 100 | 0 |  |
| switchyard | list | raw | 50 | 3,626 | 1.31× | 13.58 | 16.06 | 22.87 | 25.27 | 69.64 | 1.25× | 0.4 | 100 | 0 |  |
| switchyard | list | go | 50 | 8,199 | 2.97× | 6.08 | 7.3 | 10.04 | 19.2 | 30.71 | 2.85× | 0.8 | 100 | 0 |  |
| switchyard | create | ts | 50 | 3,599 | 1× | 13.31 | 16.99 | 23.83 | 28.68 | 106.31 | 1× | 1.5 | 100 | 0 |  |
| switchyard | create | go | 50 | 7,981 | 2.22× | 6.18 | 8.42 | 13.19 | 18.99 | 32.01 | 1.81× | 0.4 | 100 | 0 |  |
| switchyard | update | ts | 50 | 3,206 | 1× | 14.92 | 18.66 | 25.66 | 32.37 | 118.11 | 1× | 0.9 | 100 | 0 |  |
| switchyard | update | go | 50 | 7,690 | 2.4× | 6.38 | 8.73 | 12.56 | 16.2 | 23.67 | 2.04× | 1.2 | 100 | 0 |  |
| switchyard | report | ts | 1 | 86 | 1× | 11.69 | 12.63 | 16.89 | 25.72 | 34 | 1× | 3.1 | 100 | 0 |  |
| switchyard | report | raw | 1 | 119 | 1.38× | 8.45 | 9.34 | 10.96 | 13.81 | 36.63 | 1.54× | 0.8 | 100 | 0 |  |
| switchyard | report | go | 1 | 130 | 1.51× | 7.65 | 8.35 | 9.44 | 13.8 | 23.34 | 1.79× | 3.4 | 100 | 0 |  |
| switchyard | report | ts | 50 | 99 | 1× | 511.58 | 548.77 | 564.5 | 567.9 | 572.22 | 1× | 0.6 | 100 | 0 |  |
| switchyard | report | raw | 50 | 150 | 1.52× | 341.21 | 373.92 | 474.22 | 543.63 | 570.66 | 1.19× | 0.3 | 100 | 0 |  |
| switchyard | report | go | 50 | 198 | 2× | 262.31 | 280.98 | 296.98 | 300.83 | 406.13 | 1.9× | 1.3 | 100 | 0 |  |
| switchyard | webhook | ts | 50 | 1,864 | 1× | 26.05 | 29.74 | 34.86 | 104.85 | 321.22 | 1× | 1.9 | 100 | 0 |  |
| switchyard | webhook | go | 50 | 3,003 | 1.61× | 12.75 | 34.07 | 64.37 | 95.55 | 159.87 | 0.54× | 0.9 | 100 | 0 |  |

## Server CPU, memory & efficiency

Cores = average CPU cores used during the run (CPU seconds ÷ wall seconds); peak = highest 0.5 s sample. `CPU ms/req` counts Node + Go + Switchyard processes; `+ DB host ms/req` adds the host CPU spent on the Postgres VM and Docker port forwarding (whole-stack cost). `req per core-s` = requests ÷ server CPU seconds.

| mode | scenario | impl | conc | CPU ms/req | + DB host ms/req | req per core-s | node cores | node peak | go cores | go peak | switchyard cores | RSS node MB | RSS go MB | RSS switchyard MB |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| switchyard | hello | ts | 50 | 0.33 | 0.34 | 3,035 | 1.56 | 2.26 | 0 | 0 | 1.01 | 399 | 21 | 26 |
| switchyard | hello | go | 50 | 0.13 | 0.13 | 7,829 | 0.01 | 0.08 | 1.63 | 1.74 | 3.3 | 399 | 21 | 26 |
| switchyard | get-item | ts | 50 | 0.45 | 0.71 | 2,212 | 1.42 | 1.56 | 0 | 0 | 0.74 | 417 | 26 | 26 |
| switchyard | get-item | raw | 50 | 0.42 | 0.66 | 2,381 | 1.42 | 1.51 | 0 | 0 | 0.87 | 423 | 26 | 26 |
| switchyard | get-item | go | 50 | 0.21 | 0.44 | 4,683 | 0 | 0 | 1.77 | 1.95 | 2.08 | 423 | 26 | 26 |
| switchyard | list | ts | 50 | 0.71 | 1.43 | 1,403 | 1.43 | 1.57 | 0 | 0 | 0.54 | 423 | 30 | 103 |
| switchyard | list | raw | 50 | 0.56 | 1.03 | 1,779 | 1.46 | 1.56 | 0 | 0 | 0.57 | 429 | 30 | 91 |
| switchyard | list | go | 50 | 0.53 | 1.01 | 1,893 | 0 | 0 | 2.8 | 3.22 | 1.52 | 429 | 30 | 110 |
| switchyard | create | ts | 50 | 0.56 | 1.23 | 1,776 | 1.32 | 1.44 | 0 | 0 | 0.7 | 495 | 27 | 31 |
| switchyard | create | go | 50 | 0.41 | 0.84 | 2,470 | 1.08 | 1.2 | 1.03 | 1.14 | 1.12 | 499 | 27 | 29 |
| switchyard | update | ts | 50 | 0.6 | 1.28 | 1,661 | 1.31 | 1.43 | 0 | 0 | 0.64 | 500 | 25 | 24 |
| switchyard | update | go | 50 | 0.42 | 0.87 | 2,396 | 1.08 | 1.19 | 1.03 | 1.09 | 1.09 | 502 | 25 | 24 |
| switchyard | report | ts | 1 | 10.6 | 29.9 | 94 | 0.88 | 1.01 | 0 | 0 | 0.02 | 620 | 47 | 30 |
| switchyard | report | raw | 1 | 6.97 | 27.34 | 143 | 0.81 | 0.88 | 0 | 0 | 0.02 | 593 | 47 | 30 |
| switchyard | report | go | 1 | 7.49 | 28.19 | 133 | 0 | 0 | 0.94 | 1.02 | 0.02 | 575 | 41 | 29 |
| switchyard | report | ts | 50 | 12.46 | 30.4 | 80 | 1.22 | 1.34 | 0 | 0 | 0.02 | 618 | 33 | 30 |
| switchyard | report | raw | 50 | 8.58 | 28.18 | 117 | 1.26 | 1.35 | 0 | 0 | 0.03 | 641 | 33 | 31 |
| switchyard | report | go | 50 | 9.79 | 35.11 | 102 | 0 | 0 | 1.86 | 2.15 | 0.06 | 621 | 45 | 31 |
| switchyard | webhook | ts | 50 | 0.82 | 0.84 | 1,215 | 1.17 | 1.38 | 0 | 0 | 0.35 | 515 | 51 | 28 |
| switchyard | webhook | go | 50 | 2.74 | 2.75 | 365 | 0.98 | 1.18 | 6.55 | 6.86 | 0.67 | 490 | 51 | 28 |

## Postgres & Docker

`pg %` = container CPU from docker stats (cap 200%). `pg CPU ms/req` = Postgres CPU per request. `Docker host ms/req` = what macOS spends on the Docker VM + port forwarder per request (virtualization + networking overhead included). `top wait` = most common state of active backends sampled each second (CPU = running).

| mode | scenario | impl | conc | pg % mean | pg % peak | pg mem MiB | pg CPU ms/req | Docker host ms/req | VM cores | port-fwd cores | pg net MB/s | pg disk write MB | active backends | active peak | conns | top wait | buffers hit/req | rows fetched/req | disk blocks read |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| switchyard | hello | ts | 50 | 0 | 18.4 | 68 | 0 | 0 | 0.02 | 0 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 17 |
| switchyard | hello | go | 50 | 0 | 0.5 | 68 | 0 | 0 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 0 |  | 0 | 0 | 0 |
| switchyard | get-item | ts | 50 | 21 | 41.1 | 106 | 0.04 | 0.26 | 0.78 | 0.44 | 3.5 | 0 | 0.1 | 1 | 20 | CPU 56% | 3.9 | 1 | 0 |
| switchyard | get-item | raw | 50 | 14 | 15.9 | 106 | 0.03 | 0.24 | 0.8 | 0.51 | 2.4 | 0 | 0 | 1 | 20 | CPU 33% | 3 | 1 | 0 |
| switchyard | get-item | go | 50 | 49 | 55.7 | 106 | 0.03 | 0.22 | 2.32 | 1.67 | 8.3 | 0 | 0.3 | 3 | 20 | Client:ClientRead 89% | 2.8 | 1 | 0 |
| switchyard | list | ts | 50 | 44 | 122.8 | 109 | 0.16 | 0.72 | 1.26 | 0.72 | 23.6 | 0 | 5.1 | 9 | 20 | Client:ClientRead 93% | 15.8 | 727 | 0 |
| switchyard | list | raw | 50 | 50 | 58 | 109 | 0.14 | 0.47 | 1.08 | 0.62 | 27.9 | 0 | 0.3 | 2 | 20 | CPU 100% | 12.7 | 586 | 0 |
| switchyard | list | go | 50 | 146 | 166.4 | 109 | 0.18 | 0.49 | 2.74 | 1.25 | 54.4 | 0 | 2.2 | 8 | 20 | CPU 78% | 12.3 | 570 | 0 |
| switchyard | create | ts | 50 | 49 | 61.2 | 153 | 0.13 | 0.67 | 1.71 | 0.7 | 4.2 | 131 | 6.7 | 10 | 20 | Client:ClientRead 68% | 10.1 | 0 | 1 |
| switchyard | create | go | 50 | 74 | 84.3 | 165 | 0.09 | 0.44 | 2.55 | 0.95 | 4.3 | 280 | 5.6 | 10 | 20 | LWLock:WALWrite 65% | 8.5 | 0 | 0 |
| switchyard | update | ts | 50 | 46 | 72.3 | 171 | 0.14 | 0.69 | 1.6 | 0.64 | 3 | 120 | 5.9 | 10 | 20 | LWLock:WALWrite 47% | 9.2 | 1 | 0 |
| switchyard | update | go | 50 | 73 | 89.1 | 172 | 0.09 | 0.45 | 2.55 | 0.93 | 3.2 | 240 | 5 | 10 | 20 | LWLock:WALWrite 66% | 7.3 | 1 | 458 |
| switchyard | report | ts | 1 | 36 | 47.7 | 172 | 4.16 | 19.3 | 0.82 | 0.85 | 61.3 | 0 | 0.5 | 1 | 20 | CPU 100% | 1,524.7 | 22,960 | 0 |
| switchyard | report | raw | 1 | 52 | 56 | 172 | 4.35 | 20.37 | 1.19 | 1.24 | 81.7 | 0 | 0.6 | 1 | 20 | CPU 100% | 1,291.4 | 19,478 | 0 |
| switchyard | report | go | 1 | 61 | 73.5 | 172 | 4.66 | 20.55 | 1.28 | 1.36 | 101.9 | 0 | 0.64 | 1 | 20 | CPU 100% | 1,309.7 | 19,753 | 0 |
| switchyard | report | ts | 50 | 62 | 88.9 | 204 | 6.27 | 17.94 | 0.99 | 0.79 | 76.5 | 0 | 1.8 | 10 | 20 | CPU 100% | 1,368.9 | 20,580 | 0 |
| switchyard | report | raw | 50 | 85 | 104.9 | 201 | 5.7 | 19.6 | 1.5 | 1.43 | 113.5 | 0 | 0.8 | 10 | 20 | CPU 100% | 1,359.1 | 20,473 | 0 |
| switchyard | report | go | 50 | 117 | 131.8 | 179 | 5.87 | 25.32 | 2.4 | 2.62 | 159.6 | 0 | 1.2 | 3 | 20 | CPU 100% | 1,254 | 18,962 | 0 |
| switchyard | webhook | ts | 50 | 0 | 0.7 | 172 | 0 | 0.01 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 3.7 | 56 | 0 |
| switchyard | webhook | go | 50 | 0 | 2.2 | 172 | 0 | 0.01 | 0.02 | 0.01 | 0 | 0 | 0 | 0 | 20 |  | 0 | 0 | 0 |

## Load generator, host & stability

`oha cores` = load generator CPU (same machine). `host %` = whole-Mac CPU busy (100% = all 10 cores). `jitter` = per-second req/s CV within a run. `throttled` = runs with a macOS thermal/CPU-speed warning.

| mode | scenario | impl | conc | oha cores | host % mean | host % peak | req/s min | req/s max | jitter % | MB/s out | requests | throttled |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| switchyard | hello | ts | 50 | 0.51 | 39 | 52 | 7,598 | 8,271 | 27.7 | 0.4 | 236,968 |  |
| switchyard | hello | go | 50 | 1.04 | 73 | 85 | 38,212 | 39,265 | 11.6 | 1.1 | 1,163,893 |  |
| switchyard | get-item | ts | 50 | 0.37 | 46 | 75 | 4,668 | 4,782 | 108.5 | 0.9 | 142,215 |  |
| switchyard | get-item | raw | 50 | 0.45 | 50 | 95 | 5,088 | 5,678 | 89 | 1 | 162,917 |  |
| switchyard | get-item | go | 50 | 0.6 | 96 | 100 | 16,916 | 18,115 | 13.4 | 3.6 | 530,483 |  |
| switchyard | list | ts | 50 | 0.22 | 49 | 62 | 2,597 | 2,766 | 18.9 | 6.1 | 81,331 |  |
| switchyard | list | raw | 50 | 0.28 | 47 | 59 | 3,615 | 3,647 | 107 | 8 | 108,967 |  |
| switchyard | list | go | 50 | 0.56 | 97 | 100 | 8,067 | 8,223 | 15.2 | 18.3 | 245,048 |  |
| switchyard | create | ts | 50 | 0.3 | 56 | 62 | 3,536 | 3,670 | 21.3 | 0.5 | 108,143 |  |
| switchyard | create | go | 50 | 0.31 | 82 | 90 | 7,912 | 7,992 | 22.5 | 1.2 | 239,035 |  |
| switchyard | update | ts | 50 | 0.29 | 53 | 67 | 3,206 | 3,265 | 19.7 | 0.5 | 96,855 |  |
| switchyard | update | go | 50 | 0.31 | 81 | 91 | 7,653 | 7,865 | 20.8 | 1.2 | 232,222 |  |
| switchyard | report | ts | 1 | 0.01 | 31 | 41 | 81 | 87 |  | 0.1 | 2,547 |  |
| switchyard | report | raw | 1 | 0.01 | 39 | 45 | 117 | 120 |  | 0.1 | 3,565 |  |
| switchyard | report | go | 1 | 0.01 | 42 | 64 | 124 | 134 |  | 0.1 | 3,886 |  |
| switchyard | report | ts | 50 | 0.01 | 36 | 74 | 98 | 100 |  | 0.1 | 3,000 |  |
| switchyard | report | raw | 50 | 0.01 | 48 | 68 | 149 | 150 |  | 0.1 | 4,565 |  |
| switchyard | report | go | 50 | 0.02 | 76 | 96 | 194 | 200 |  | 0.1 | 6,071 |  |
| switchyard | webhook | ts | 50 | 0.14 | 24 | 39 | 1,791 | 1,867 | 42.5 | 0.2 | 55,287 |  |
| switchyard | webhook | go | 50 | 0.16 | 92 | 95 | 2,964 | 3,028 | 24.6 | 0.4 | 90,064 |  |

## Server lifecycle

| mode | ready ms | first TS ms | first Go ms (cold) | 2nd Go ms | idle RSS node MB | idle RSS go MB | idle RSS switchyard MB | RSS node after all MB | RSS go after all MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| switchyard | 305 | 3.6 | 26.7 | 0.9 | 122 | 13 | 14 | 466 | 49 |

Environment: Apple M5, 10 cores, 16 GB, macOS 26.7.3 · Next 16.5.0 · Node v24.21.0 · go version go1.26.1 darwin/arm64 · oha 1.17.0 · postgres (PostgreSQL) 17.12 (Debian 17.12-1.pgdg13+1) · Docker 29.10.1 · VM 10 CPUs / 8319438848 B · pg limits 2000000000 nanoCPUs, 2147483648 B mem
