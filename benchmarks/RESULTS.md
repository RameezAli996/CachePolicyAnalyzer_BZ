# Benchmark results

- Date: 2026-12-12T11:37:44.211Z
- Node: v24.20.0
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
| LRU | 100 | 99,333 | 12.8 | 45.8 | 7,791,075 | 2,183,544 | 3.6x |
| LFU | 100 | 97,911 | 30.4 | 120.5 | 3,290,177 | 830,085 | 4.0x |
| LRU | 1000 | 94,301 | 16.5 | 298.3 | 6,046,461 | 335,226 | 18.0x |
| LFU | 1000 | 90,839 | 16.8 | 1089.9 | 5,941,276 | 91,751 | 64.8x |
| LRU | 10000 | 60,244 | 18.0 | 6501.5 | 5,566,720 | 15,381 | 361.9x |
| LFU | 10000 | 57,395 | 24.5 | 8724.6 | 4,076,325 | 11,462 | 355.6x |

Timings depend on the machine they were run on.
