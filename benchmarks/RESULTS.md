# Benchmark results

- Date: 2026-12-12T13:04:15.240Z
- Node: v24.20.0
- CPU: 12th Gen Intel(R) Core(TM) i5-1235U (12 logical cores)
- RAM: 15.7 GB
- OS: Windows 11 Home (10.0.26200, x64)
- Seed: 42, requests per run: 100,000
- Timing: median of 5 runs after a warm-up run

## Hit rate (capacity 50)

| Workload | FIFO % | LRU % | LFU % | LRU minus LFU (pp) | Winner |
|---|---|---|---|---|---|
| recency | 84.92 | 85.08 | 18.03 | 67.04 | LRU |
| zipfian | 50.46 | 56.48 | 65.25 | -8.77 | LFU |

pp = percentage points. Positive gap means LRU is ahead, negative means LFU is ahead.

## Speed: optimized O(1) vs naive O(n) (Zipfian s=0.5, 39,086 distinct keys actually requested)

| Policy | Capacity | Evictions | Optimized (ms) | Naive (ms) | Optimized req/s | Naive req/s | Speedup |
|---|---|---|---|---|---|---|---|
| LRU | 100 | 99,333 | 14.7 | 52.8 | 6,800,454 | 1,893,699 | 3.6x |
| LFU | 100 | 97,911 | 30.8 | 137.0 | 3,246,585 | 729,702 | 4.4x |
| LRU | 1000 | 94,301 | 17.7 | 297.8 | 5,660,110 | 335,753 | 16.9x |
| LFU | 1000 | 90,839 | 21.5 | 1148.9 | 4,651,942 | 87,041 | 53.4x |
| LRU | 10000 | 60,244 | 18.6 | 6430.7 | 5,387,641 | 15,550 | 346.5x |
| LFU | 10000 | 57,395 | 55.5 | 17910.7 | 1,803,222 | 5,583 | 323.0x |

Verified: optimized and naive versions gave identical hit and eviction counts in all 6 speed comparisons (per-request equivalence is tested in tests/naive.test.js).

Timings depend on the machine they were run on.
