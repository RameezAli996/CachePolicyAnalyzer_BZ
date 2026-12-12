'use strict';

// Benchmark script.
//   Part 1: hit rate of FIFO, LRU and LFU on the same seeded workloads.
//   Part 2: speed of our O(1) LRU/LFU against the naive O(n) versions.
// Results are printed and saved to benchmarks/RESULTS.md.
// Only quote numbers that this script produced.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { generateWorkload } = require('../src/workloads');
const { runBenchmark } = require('../src/benchmarkRunner');
const LRUCache = require('../src/policies/LRUCache');
const LFUCache = require('../src/policies/LFUCache');
const NaiveLRU = require('../src/naive/NaiveLRU');
const NaiveLFU = require('../src/naive/NaiveLFU');

const SEED = 42; // same seed => every policy sees the identical sequence
const NUM_REQUESTS = Number(process.env.REQUESTS) || 100000;
const RUNS = Number(process.env.RUNS) || 5; // timing runs per measurement
const HIT_RATE_CAPACITY = 50;
const SPEED_CAPACITIES = [100, 1000, 10000];
// Many more distinct keys than the biggest capacity, so big caches still evict.
const SPEED_UNIVERSE = 50000;
const SPEED_S = 0.5; // mild skew, so many different keys really get requested

// ---------- Part 1: hit rate ----------

function hitRateSection() {
  const rows = [];
  for (const id of ['recency', 'zipfian']) {
    const keys = generateWorkload(id, { numRequests: NUM_REQUESTS, seed: SEED });
    const { results, bestPolicies } = runBenchmark(keys, HIT_RATE_CAPACITY);
    const pct = {};
    for (const r of results) pct[r.policy] = r.hitRate * 100;
    rows.push({
      workload: id,
      fifo: pct.fifo,
      lru: pct.lru,
      lfu: pct.lfu,
      gap: pct.lru - pct.lfu, // positive = LRU ahead, negative = LFU ahead
      winner: bestPolicies.join(' / ').toUpperCase(),
    });
  }
  return rows;
}

// ---------- Part 2: speed ----------

// Runs one cache over all keys once. Cache creation is inside the timing,
// the key generation is not. Also counts hits and evictions.
function timeRun(makeCache, keys) {
  const cache = makeCache();
  const start = process.hrtime.bigint();
  let hits = 0;
  let evictions = 0;
  for (let i = 0; i < keys.length; i++) {
    const result = cache.access(keys[i]);
    if (result.hit) hits++;
    else if (result.evicted !== null) evictions++;
  }
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  return { ms, hits, evictions };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// Warm-up run first (lets V8 optimise the code), then RUNS timed runs.
function measure(makeCache, keys) {
  timeRun(makeCache, keys.slice(0, 5000));
  const times = [];
  let hits = null;
  let evictions = null;
  for (let r = 0; r < RUNS; r++) {
    const out = timeRun(makeCache, keys);
    times.push(out.ms);
    hits = out.hits;
    evictions = out.evictions;
  }
  return { medianMs: median(times), hits, evictions };
}

function speedSection() {
  const keys = generateWorkload('zipfian', {
    numRequests: NUM_REQUESTS,
    seed: SEED,
    universe: SPEED_UNIVERSE,
    s: SPEED_S,
  });
  const distinct = new Set(keys).size; // how many different keys were really requested
  const pairs = [
    { policy: 'LRU', fast: (c) => new LRUCache(c), naive: (c) => new NaiveLRU(c) },
    { policy: 'LFU', fast: (c) => new LFUCache(c), naive: (c) => new NaiveLFU(c) },
  ];

  const rows = [];
  for (const capacity of SPEED_CAPACITIES) {
    for (const pair of pairs) {
      console.log(`  timing ${pair.policy}, capacity ${capacity} ...`);
      const fast = measure(() => pair.fast(capacity), keys);
      const naive = measure(() => pair.naive(capacity), keys);
      // Fairness check: both versions must behave identically.
      if (fast.hits !== naive.hits || fast.evictions !== naive.evictions) {
        throw new Error(`${pair.policy} capacity ${capacity}: hits or evictions differ`);
      }
      rows.push({
        policy: pair.policy,
        capacity,
        evictions: fast.evictions,
        fastMs: fast.medianMs,
        naiveMs: naive.medianMs,
        speedup: naive.medianMs / fast.medianMs,
        fastRps: keys.length / (fast.medianMs / 1000),
        naiveRps: keys.length / (naive.medianMs / 1000),
      });
    }
  }
  return { rows, distinct };
}

// ---------- Output ----------

const fmt = (n, d = 2) => n.toFixed(d);
const rps = (n) => Math.round(n).toLocaleString('en-US');

function buildMarkdown(hitRows, speedRows, distinct) {
  const lines = [];
  lines.push('# Benchmark results', '');
  lines.push(`- Date: ${new Date().toISOString()}`);
  lines.push(`- Node: ${process.version}`);
  lines.push(`- CPU: ${os.cpus()[0].model.trim()} (${os.cpus().length} logical cores)`);
  lines.push(`- RAM: ${(os.totalmem() / 1024 ** 3).toFixed(1)} GB`);
  lines.push(`- OS: ${os.version()} (${os.release()}, ${os.arch()})`);
  lines.push(`- Seed: ${SEED}, requests per run: ${NUM_REQUESTS.toLocaleString('en-US')}`);
  lines.push(`- Timing: median of ${RUNS} runs after a warm-up run`, '');

  lines.push(`## Hit rate (capacity ${HIT_RATE_CAPACITY})`, '');
  lines.push('| Workload | FIFO % | LRU % | LFU % | LRU minus LFU (pp) | Winner |');
  lines.push('|---|---|---|---|---|---|');
  for (const r of hitRows) {
    lines.push(
      `| ${r.workload} | ${fmt(r.fifo)} | ${fmt(r.lru)} | ${fmt(r.lfu)} | ${fmt(r.gap)} | ${r.winner} |`
    );
  }
  lines.push('', 'pp = percentage points. Positive gap means LRU is ahead, negative means LFU is ahead.', '');

  lines.push(
    `## Speed: optimized O(1) vs naive O(n) (Zipfian s=${SPEED_S}, ${distinct.toLocaleString('en-US')} distinct keys actually requested)`,
    ''
  );
  lines.push('| Policy | Capacity | Evictions | Optimized (ms) | Naive (ms) | Optimized req/s | Naive req/s | Speedup |');
  lines.push('|---|---|---|---|---|---|---|---|');
  for (const r of speedRows) {
    lines.push(
      `| ${r.policy} | ${r.capacity} | ${r.evictions.toLocaleString('en-US')} | ${fmt(r.fastMs, 1)} | ${fmt(r.naiveMs, 1)} | ${rps(r.fastRps)} | ${rps(r.naiveRps)} | ${fmt(r.speedup, 1)}x |`
    );
  }
  lines.push(
    '',
    `Verified: optimized and naive versions gave identical hit and eviction counts in all ${speedRows.length} speed comparisons (per-request equivalence is tested in tests/naive.test.js).`
  );
  lines.push('', 'Timings depend on the machine they were run on.', '');
  return lines.join('\n');
}

function main() {
  console.log('Part 1: hit rates');
  const hitRows = hitRateSection();
  console.log('Part 2: speed (naive versions are slow on purpose, please wait)');
  const speed = speedSection();
  console.log(
    `Verified: optimized and naive versions gave identical hit and eviction counts in all ${speed.rows.length} comparisons.`
  );

  const markdown = buildMarkdown(hitRows, speed.rows, speed.distinct);
  console.log('\n' + markdown);
  fs.writeFileSync(path.join(__dirname, 'RESULTS.md'), markdown);
  console.log('Saved to benchmarks/RESULTS.md');
}

main();