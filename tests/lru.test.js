const test = require('node:test');
const assert = require('node:assert');
const LRUCache = require('../src/policies/LRUCache');

const run = (cache, keys) => keys.map((k) => cache.access(k));

test('LRU: Example 1 (A,B,A,C, cap 2) evicts B', () => {
  const r = run(new LRUCache(2), ['A', 'B', 'A', 'C']);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, false, true, false]);
  assert.strictEqual(r[3].evicted, 'B'); // A was just re-accessed
});

test('LRU: Example 2 (A,A,A,B,C,D, cap 2) evicts A then B', () => {
  const r = run(new LRUCache(2), ['A', 'A', 'A', 'B', 'C', 'D']);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, true, true, false, false, false]);
  assert.deepStrictEqual(r.map((x) => x.evicted).filter((e) => e !== null), ['A', 'B']);
});

test('LRU: keys() lists most recent first', () => {
  const c = new LRUCache(3);
  run(c, ['A', 'B', 'C', 'A']);
  assert.deepStrictEqual(c.keys(), ['A', 'C', 'B']);
});

test('LRU: capacity 1', () => {
  const r = run(new LRUCache(1), ['A', 'A', 'B', 'A']);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, true, false, false]);
});

test('LRU: never exceeds capacity', () => {
  const c = new LRUCache(3);
  for (let i = 0; i < 100; i++) c.access(i % 7);
  assert.ok(c.size() <= 3);
});
