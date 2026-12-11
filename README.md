# CachePolicyAnalyzer

Compare FIFO, LRU and LFU cache eviction policies on recency-biased and Zipfian workloads.
Story: CDN edge cache serving video thumbnails.

> Full README (problem, complexity, trade-offs, benchmark results, screenshot) is filled in on the final day.

## Setup
```bash
npm install
npm test
```

## The contract every policy follows
```js
policy.access(key)  // -> { hit: boolean, evicted: key | null }
policy.size()       // number of keys currently cached
policy.keys()       // keys currently cached
```

## Structure
```
src/policies/     FIFOCache, LRUCache, LFUCache (all follow the contract)
src/structures/   DoublyLinkedList (shared)
src/workloads/    workload generators
src/simulator.js  runs a policy over a key sequence
tests/            unit tests (node:test)
docs/             exercise + interview prep
```

## Team workflow
- Never push to `main` directly; open a Pull Request from your feature branch.
- Commit small and often: `feat:`, `fix:`, `test:`, `docs:`.
- Before starting work: `git pull origin main`.

| Member | Owns | Branch |
|---|---|---|
| 1 | FIFO, LRU, simulator, API, deployment | `feature/fifo-lru`, `feature/api` |
| 2 | LFU, tests, benchmark | `feature/lfu`, `feature/benchmark` |
| 3 | Workloads, UI, README, demo | `feature/workloads`, `feature/ui` |
