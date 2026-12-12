# CachePolicyAnalyzer

Compare three cache eviction policies, **FIFO**, **LRU** and **LFU**, and see with measured hit rates why no single policy wins on every workload.

**Story:** a CDN edge cache serving video thumbnails (Hotstar/Netflix style). The cache holds a small number of thumbnails. When it is full and a new thumbnail is requested, the eviction policy decides which one to throw out.

| | |
| --- | --- |
| **Live backend (API)** | https://cachepolicyanalyzer-bz.onrender.com |
| **Live app (UI)** | `TODO: frontend URL (Member 3)` |
| **Demo video** | `TODO: link (Member 3)` |

> The backend runs on a free tier and **sleeps after about 15 minutes without traffic**. The first request after a break can take 30 to 60 seconds. Open `/health` before a demo to wake it up.

`TODO (Member 3): add a screenshot of the Simulator page and one of the Benchmark page, for example ![Simulator](docs/screenshots/simulator.png)`

---

## Table of contents

1. [Problem statement](#1-problem-statement)
2. [The algorithms](#2-the-algorithms)
3. [Workloads](#3-workloads)
4. [Benchmark results](#4-benchmark-results)
5. [Trade-offs and findings](#5-trade-offs-and-findings)
6. [Architecture and API](#6-architecture-and-api)
7. [Setup](#7-setup)
8. [Project structure](#8-project-structure)
9. [Testing](#9-testing)
10. [Deployment](#10-deployment)
11. [Limitations](#11-limitations)
12. [Team](#12-team)

---

## 1. Problem statement

A cache is a small, fast store that keeps copies of data so the slow source does not have to be asked every time. When the cache is full, a new item can only be stored if an old one is **evicted**. The rule that chooses the victim is the **eviction policy**, and it decides the **hit rate**: the fraction of requests found in the cache.

Given a sequence of requests (keys) and a fixed capacity, we implement FIFO, LRU and LFU, run them on the same request sequences, and compare:

1. **Quality**: hit rate on a recency-biased workload and on a skewed (Zipfian) workload.
2. **Speed**: our O(1) implementations against deliberately naive O(n) versions.

The central result: **LRU wins when recent keys are likely to come back, LFU wins when a small set of keys stays popular, and neither wins both.**

## 2. The algorithms

Every policy follows one contract, so the simulator, benchmark and API treat them the same way:

```js
policy.access(key)  // -> { hit: boolean, evicted: key | null }
policy.size()       // number of keys currently cached
policy.keys()       // keys currently cached
```

| Policy | Evicts | Data structures | Time per access | Space (capacity n) |
| --- | --- | --- | --- | --- |
| **FIFO** | The key inserted earliest, ignoring use | Hashmap + queue (linked list) | O(1) | O(n) |
| **LRU** | The key unused for the longest time | Hashmap + doubly linked list | O(1) | O(n) |
| **LFU** | The key used the fewest times | Hashmap + frequency buckets + `minFreq` | O(1) amortized | O(n) |

### FIFO (baseline)
New keys go to the front of a linked list and the oldest is removed from the back. A hit changes nothing, so a key that was inserted early but is still heavily used is evicted as soon as newer keys arrive.

### LRU
A hashmap maps each key to its node in a doubly linked list. The front is the most recently used and the back is the least recently used.
- **Hit:** unlink the node using its `prev` and `next` pointers and put it at the front.
- **Miss on a full cache:** remove the node at the back, delete its key from the hashmap (the node stores its key for this reason), then add the new node at the front.

Every step is O(1). A doubly linked list (not a singly linked one) is what makes removing a node from the middle O(1), and sentinel head and tail nodes remove all the empty-list special cases.

### LFU
Keys are grouped into **buckets by use count**, each bucket being a doubly linked list. A variable `minFreq` always names the lowest count currently present, so the next victim is found without scanning.
- **Hit:** move the key from bucket `f` to bucket `f + 1`. If bucket `f` becomes empty and `f` was `minFreq`, increase `minFreq`.
- **Miss on a full cache:** evict from bucket `minFreq`. **Tie-break:** among keys with the lowest count, evict the *least recently used* one (the back of that bucket's list).
- The new key enters bucket 1 and `minFreq` becomes 1.

The cost is amortized O(1): no operation ever scans all keys.

### Worked examples (capacity 2)

| Sequence | LRU | FIFO | LFU |
| --- | --- | --- | --- |
| A, B, A, C | evicts **B** | evicts **A** | n/a |
| A, A, A, B, C, D | evicts A, then B | n/a | evicts B, then C |

In the first row FIFO throws away A even though A was just reused, while LRU protects it. In the second row LRU loses A once B and C are more recent, while LFU keeps A for its higher count.

## 3. Workloads

A workload is a long list of keys in request order. Both generators use a **seeded random number generator**, so the same seed always produces the same sequence and results are reproducible.

| Workload | Idea | Favors |
| --- | --- | --- |
| **Recency-biased** | With some probability a recently requested key is requested again, otherwise a new key appears. The popular set **shifts over time**, so old popular keys go cold. | LRU |
| **Zipfian (skewed)** | The key ranked *i* is requested with probability proportional to 1 / *i*^s. A few keys receive most requests. | LFU |

`TODO (Member 3): list the final parameters (p, k, number of keys, exponent s) so results can be reproduced exactly.`

## 4. Benchmark results

All numbers come from `benchmarks/run.js` (seed 42, 100,000 requests per run). Full output is in [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md).

### 4.1 Hit rate (capacity 50)

| Workload | FIFO | LRU | LFU | Winner | Gap |
| --- | --- | --- | --- | --- | --- |
| Recency-biased | 84.92% | **85.08%** | 18.03% | LRU | **+67.04 points** over LFU |
| Zipfian | 50.46% | 56.48% | **65.25%** | LFU | **+8.77 points** over LRU, +14.79 over FIFO |

**No policy wins both workloads.** The hit rates are deterministic, and we verified that the live API (`POST /benchmark`) returns exactly the same numbers as the benchmark script.

### 4.2 Speed: O(1) implementations vs naive O(n)

The naive versions scan every cached key to find the victim. They exist only for benchmarking. The script verifies that the optimized and naive versions produce **identical hit and eviction counts** in all 6 speed comparisons, and `tests/naive.test.js` checks per-request equivalence.

Workload for this table: Zipfian with exponent 0.5 over many keys (39,086 distinct keys requested), chosen because it forces many evictions. Timing is the median of 5 runs after a warm-up run.

| Policy | Capacity | Optimized | Naive | Speedup |
| --- | --- | --- | --- | --- |
| LRU | 100 | 14.7 ms | 52.8 ms | 3.6x |
| LFU | 100 | 30.8 ms | 137.0 ms | 4.4x |
| LRU | 1,000 | 17.7 ms | 297.8 ms | 16.9x |
| LFU | 1,000 | 21.5 ms | 1,148.9 ms | 53.4x |
| LRU | 10,000 | 18.6 ms | 6,430.7 ms | **346.5x** |
| LFU | 10,000 | 55.5 ms | 17,910.7 ms | **323.0x** |

The naive cost grows with capacity (O(n) per eviction) while the optimized cost stays low, so the speedup widens as the cache grows: roughly 4x at capacity 100 and more than 300x at capacity 10,000.

**Machine:** Intel Core i5-1235U (12 logical cores), 15.7 GB RAM, Windows 11 Home, Node v24.20.0. Timings depend on the machine and vary a little between runs, so compare the ratios, not the absolute milliseconds. Hit rates do not depend on the machine.

---

## 5. Trade-offs and findings

- **LRU suits recency-biased traffic.** It forgets old keys naturally. On the shifting workload it beat LFU by about 67 points.
- **LFU suits stable, skewed popularity.** Popular keys build high counts and one-off requests cannot push them out. On the Zipfian workload it beat LRU by about 9 points and FIFO by about 15.
- **LFU's weakness is stale popularity.** A key that was hugely popular earlier keeps a high count after it goes cold and occupies a slot while fresher keys are evicted. That is why LFU collapses to 18% on the recency workload. Real systems fix this with aging or decaying counts.
- **LRU's weakness is scans.** One burst of one-off requests can push genuinely popular keys out.
- **FIFO is the cheapest to reason about but ignores usage.** On the recency workload at capacity 50 it is almost tied with LRU (84.92% vs 85.08%) because the window of recent keys is small compared to the cache, so the honest claim is that FIFO is *close*, not that LRU is far ahead there.
- **Complexity vs simplicity.** LFU needs the most bookkeeping (buckets plus `minFreq`) and has the most subtle edge cases (tie-breaks), but all three run in O(1) per access.

## 6. Architecture and API

```
workloads (seeded key sequences)
        |
        v
policies: FIFO, LRU, LFU  (all follow access(key) -> { hit, evicted })
        |
        v
simulator -> step-by-step trace        benchmark runner -> hit rates
        |                                      |
        +---------------> Express API <--------+
                               |
                               v
                         React UI (Simulator, Benchmark)
```

Base URL (live): `https://cachepolicyanalyzer-bz.onrender.com`. Base URL (local): `http://localhost:3000`. Full request and response shapes are in [`docs/API.md`](docs/API.md).

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | Is the server up? |
| `GET /policies` | Lists `fifo`, `lru`, `lfu` |
| `GET /workloads` | Lists the workload generators |
| `POST /simulate` | Runs one policy over a key list and returns a step-by-step trace (hit or miss, evicted key, cache contents) |
| `POST /benchmark` | Generates one workload, runs all three policies on the same sequence, and returns hit rates |

Example:

```bash
curl -X POST https://cachepolicyanalyzer-bz.onrender.com/benchmark \
  -H "Content-Type: application/json" \
  -d '{"workload":"zipfian","capacity":50,"numRequests":100000,"seed":42}'
```

Errors are always JSON, `{ "error": "message" }`, with status 400 (bad input), 404, 413 or 500.

## 7. Setup

Requirements: Node.js 18 or newer and Git.

```bash
git clone https://github.com/RameezAli996/CachePolicyAnalyzer_BZ.git
cd CachePolicyAnalyzer_BZ
npm install
```

**Run the backend**

```bash
npm start            # http://localhost:3000
```

**Run the tests**

```bash
npm test
```

**Run the benchmark** (the naive versions are slow on purpose, so allow a few minutes)

```bash
node benchmarks/run.js
```

**Run the UI**

```bash
cd client
npm install
npm run dev
```

The UI reads the backend address from `VITE_API_URL` (see `client/.env.example`). It defaults to the live backend. To use a local backend, set `VITE_API_URL=http://localhost:3000` with no trailing slash.

## 8. Project structure

```
src/
  policies/      FIFOCache, LRUCache, LFUCache, CachePolicy (contract), index.js (registry)
  structures/    DoublyLinkedList shared by the policies
  workloads/     seeded generators (recency-biased, Zipfian)
  naive/         O(n) LRU and LFU, used only for benchmarking
  simulator.js   runs a policy over keys and records every step
  benchmarkRunner.js  runs all policies on one key list
  app.js         Express routes        server.js   starts the server
benchmarks/      run.js and RESULTS.md
client/          React UI (Vite)
tests/           unit and API tests
docs/            API.md, EXERCISE.md, INTERVIEW_PREP.md
```

## 9. Testing

Tests use Node's built-in runner (`node:test`). They cover:

- the spec examples (FIFO vs LRU divergence, LRU vs LFU divergence)
- LFU tie-breaking, capacity 1, capacity larger than the number of distinct keys, repeated single keys
- invalid input for every API route, including malformed JSON
- that each naive version gives identical hits and evictions to its optimized version
- workload determinism (same seed, same sequence)
- **a requirement test:** LRU beats LFU on the recency workload and LFU beats LRU on the Zipfian workload. If someone retunes a workload so that one policy wins both, the suite fails.

## 10. Deployment

- **Backend:** Render web service (free tier), build command `npm install`, start command `npm start`. It redeploys automatically on every push to `main`.
- **Frontend:** `TODO (Member 3): Vercel or Netlify, with VITE_API_URL set to the backend URL.`
- **Backup demo:** `TODO: screen recording link`, kept in case the live deployment is unavailable.

## 11. Limitations

- The caches are in-memory and single-process. There is no persistence, TTL expiry or thread safety.
- The workloads are synthetic. Real traffic mixes recency and frequency, which is why production systems use hybrids such as ARC or TinyLFU.
- Timing results depend on the machine, so compare ratios, not absolute milliseconds.
- On the free hosting tier the backend sleeps when idle and the first request is slow.

## 12. Team

| Member | Role |
| --- | --- |
| Member 1 (`TODO: name`) | Project skeleton, FIFO, LRU, simulator, Express API, deployment |
| Member 2 (`TODO: name`) | LFU, naive versions, tests, benchmark |
| Member 3 (`TODO: name`) | Workloads, React UI, documentation, demo |

Every member can explain every part of the code. Commit history shows work from all three members.
