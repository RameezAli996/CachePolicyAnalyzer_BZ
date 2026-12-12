const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');
const { runBenchmark } = require('../src/benchmarkRunner');

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = createApp().listen(0, resolve);
  });
  base = `http://localhost:${server.address().port}`;
});

test.after(() => server.close());

const post = (path, body) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const rate = (data, policy) => data.results.find((r) => r.policy === policy).hitRate;

// ---- runBenchmark (pure function) ----

test('runBenchmark: spec Example 1 (A,B,A,C, capacity 2)', () => {
  const { results } = runBenchmark(['A', 'B', 'A', 'C'], 2);
  assert.deepStrictEqual(results.map((r) => r.policy), ['fifo', 'lru', 'lfu']);
  for (const r of results) {
    assert.strictEqual(r.hits, 1);
    assert.strictEqual(r.misses, 3);
    assert.strictEqual(r.hitRate, 0.25);
  }
});

test('runBenchmark: ties list every top policy', () => {
  const { best, bestPolicies } = runBenchmark(['A', 'B', 'A', 'C'], 2);
  assert.strictEqual(best, 'fifo');
  assert.deepStrictEqual(bestPolicies, ['fifo', 'lru', 'lfu']);
});

test('runBenchmark: LFU beats LRU on spec Example 2 pattern repeated', () => {
  // A is hot; one-off keys flow through. LFU keeps A, LRU loses it.
  const keys = [];
  for (let i = 0; i < 50; i++) keys.push('A', 'A', 'A', 'x' + i, 'y' + i);
  const { results } = runBenchmark(keys, 2);
  const get = (p) => results.find((r) => r.policy === p).hitRate;
  assert.ok(get('lfu') > get('lru'));
});

test('runBenchmark: empty key list', () => {
  const { results } = runBenchmark([], 3);
  assert.ok(results.every((r) => r.hitRate === 0 && r.hits === 0));
});

// ---- GET /workloads ----

test('GET /workloads lists recency and zipfian', async () => {
  const res = await fetch(base + '/workloads');
  assert.strictEqual(res.status, 200);
  const { workloads } = await res.json();
  const ids = workloads.map((w) => w.id);
  assert.ok(ids.includes('recency'));
  assert.ok(ids.includes('zipfian'));
  for (const w of workloads) {
    assert.strictEqual(typeof w.name, 'string');
    assert.strictEqual(typeof w.description, 'string');
  }
});

// ---- POST /benchmark ----

test('POST /benchmark: response shape and arithmetic', async () => {
  const res = await post('/benchmark', { workload: 'zipfian', capacity: 100, numRequests: 5000, seed: 42 });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.workload, 'zipfian');
  assert.strictEqual(data.numRequests, 5000);
  assert.strictEqual(data.seed, 42);
  assert.deepStrictEqual(data.results.map((r) => r.policy), ['fifo', 'lru', 'lfu']);
  for (const r of data.results) {
    assert.strictEqual(r.hits + r.misses, 5000);
    assert.strictEqual(r.hitRate, r.hits / 5000);
  }
  const top = Math.max(...data.results.map((r) => r.hitRate));
  assert.strictEqual(rate(data, data.best), top);
  assert.ok(data.bestPolicies.includes(data.best));
});

test('POST /benchmark: seed defaults to 42 and results are repeatable', async () => {
  const body = { workload: 'recency', capacity: 50, numRequests: 3000 };
  const a = await (await post('/benchmark', body)).json();
  const b = await (await post('/benchmark', { ...body, seed: 42 })).json();
  assert.strictEqual(a.seed, 42);
  assert.deepStrictEqual(a.results, b.results);
});

// The central requirement of the whole project.
test('REQUIREMENT: LRU beats LFU on recency, LFU beats LRU on zipfian (capacity 50)', async () => {
  const recency = await (await post('/benchmark', { workload: 'recency', capacity: 50, numRequests: 20000, seed: 42 })).json();
  const zipfian = await (await post('/benchmark', { workload: 'zipfian', capacity: 50, numRequests: 20000, seed: 42 })).json();
  assert.ok(rate(recency, 'lru') > rate(recency, 'lfu'), 'LRU should win the recency workload');
  assert.ok(rate(zipfian, 'lfu') > rate(zipfian, 'lru'), 'LFU should win the zipfian workload');
});

test('POST /benchmark: bad workload -> 400', async () => {
  for (const workload of ['nope', 5, undefined]) {
    const res = await post('/benchmark', { workload, capacity: 10, numRequests: 100 });
    assert.strictEqual(res.status, 400, `workload ${workload}`);
  }
});

test('POST /benchmark: bad capacity -> 400', async () => {
  for (const capacity of [0, -5, 1.5, 'ten', 100001, undefined]) {
    const res = await post('/benchmark', { workload: 'zipfian', capacity, numRequests: 100 });
    assert.strictEqual(res.status, 400, `capacity ${capacity}`);
  }
});

test('POST /benchmark: bad numRequests -> 400', async () => {
  for (const numRequests of [0, -1, 2.5, 'many', 100001, undefined]) {
    const res = await post('/benchmark', { workload: 'zipfian', capacity: 10, numRequests });
    assert.strictEqual(res.status, 400, `numRequests ${numRequests}`);
  }
});

test('POST /benchmark: bad seed -> 400', async () => {
  for (const seed of [1.5, 'abc', null]) {
    const res = await post('/benchmark', { workload: 'zipfian', capacity: 10, numRequests: 100, seed });
    assert.strictEqual(res.status, 400, `seed ${seed}`);
  }
});

test('POST /benchmark: missing body -> 400', async () => {
  const res = await fetch(base + '/benchmark', { method: 'POST' });
  assert.strictEqual(res.status, 400);
});
