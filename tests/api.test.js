const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = createApp().listen(0, resolve); // port 0 = any free port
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

test('GET /health', async () => {
  const res = await fetch(base + '/health');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { status: 'ok' });
});

test('GET /policies lists fifo, lru, lfu', async () => {
  const body = await (await fetch(base + '/policies')).json();
  assert.deepStrictEqual(body.policies, ['fifo', 'lru', 'lfu']);
});

test('POST /simulate: LRU Example 1', async () => {
  const res = await post('/simulate', { policy: 'lru', capacity: 2, keys: ['A', 'B', 'A', 'C'] });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.hits, 1);
  assert.strictEqual(body.hitRate, 0.25);
  assert.strictEqual(body.trace[3].evicted, 'B');
  assert.deepStrictEqual(body.trace[3].cache, ['C', 'A']);
});

test('POST /simulate: FIFO Example 1 evicts A', async () => {
  const body = await (await post('/simulate', { policy: 'fifo', capacity: 2, keys: ['A', 'B', 'A', 'C'] })).json();
  assert.strictEqual(body.trace[3].evicted, 'A');
});

test('POST /simulate: numbers and strings are the same key', async () => {
  const body = await (await post('/simulate', { policy: 'lru', capacity: 2, keys: [1, '1'] })).json();
  assert.strictEqual(body.hits, 1);
});

test('POST /simulate: bad policy -> 400', async () => {
  const res = await post('/simulate', { policy: 'xyz', capacity: 2, keys: ['A'] });
  assert.strictEqual(res.status, 400);
});

test('POST /simulate: bad capacity -> 400', async () => {
  for (const capacity of [0, -1, 1.5, 'two', undefined]) {
    const res = await post('/simulate', { policy: 'lru', capacity, keys: ['A'] });
    assert.strictEqual(res.status, 400, `capacity ${capacity}`);
  }
});

test('POST /simulate: bad keys -> 400', async () => {
  assert.strictEqual((await post('/simulate', { policy: 'lru', capacity: 2, keys: 'ABC' })).status, 400);
  assert.strictEqual((await post('/simulate', { policy: 'lru', capacity: 2, keys: [{}] })).status, 400);
});

test('POST /simulate: empty keys is valid', async () => {
  const body = await (await post('/simulate', { policy: 'lru', capacity: 2, keys: [] })).json();
  assert.strictEqual(body.hitRate, 0);
});

test('POST /simulate: LFU', async () => {
  const res = await post('/simulate', { policy: 'lfu', capacity: 2, keys: ['A'] });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.trace[0].hit, false);
  assert.deepStrictEqual(body.trace[0].cache, ['A']);
});

test('unknown route -> 404', async () => {
  assert.strictEqual((await fetch(base + '/nope')).status, 404);
});
test('broken JSON body -> clean JSON 400 (no HTML, no file paths)', async () => {
  const res = await fetch(base + '/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{policy: lru',
  });
  assert.strictEqual(res.status, 400);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.strictEqual(body.error, 'request body is not valid JSON');
});

test('missing body -> 400 with a helpful message', async () => {
  const res = await fetch(base + '/simulate', { method: 'POST' });
  assert.strictEqual(res.status, 400);
});