const test = require('node:test');
const assert = require('node:assert');
const FIFOCache = require('../src/policies/FIFOCache');

const run = (cache, keys) => keys.map((k) => cache.access(k));

test('FIFO: Example 1 (A,B,A,C, cap 2) evicts A', () => {
  const r = run(new FIFOCache(2), ['A', 'B', 'A', 'C']);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, false, true, false]);
  assert.strictEqual(r[3].evicted, 'A'); // oldest inserted, even though just reused
});

test('FIFO: capacity 1 evicts every time', () => {
  const r = run(new FIFOCache(1), ['A', 'B', 'A']);
  assert.deepStrictEqual(r.map((x) => x.evicted), [null, 'A', 'B']);
});

test('FIFO: never exceeds capacity', () => {
  const c = new FIFOCache(3);
  for (let i = 0; i < 100; i++) c.access(i);
  assert.strictEqual(c.size(), 3);
});

test('FIFO: rejects invalid capacity', () => {
  assert.throws(() => new FIFOCache(0), RangeError);
});
