
const test = require('node:test');
const assert = require('node:assert');
const LFUCache = require('../src/policies/LFUCache');

// Runs every key through the cache and returns one { hit, evicted } per key.
const run = (cache, keys) => keys.map((k) => cache.access(k));
const hits = (results) => results.map((x) => x.hit);
const evictions = (results) => results.map((x) => x.evicted).filter((e) => e !== null);

test('LFU: Example 2 (A,A,A,B,C,D, cap 2) evicts B then C', () => {
  const r = run(new LFUCache(2), ['A', 'A', 'A', 'B', 'C', 'D']);
  assert.deepStrictEqual(hits(r), [false, true, true, false, false, false]);
  assert.deepStrictEqual(evictions(r), ['B', 'C']);
});

test('LFU: tie-break evicts the least recently used among equal counts', () => {
  // After A,B,A,B both have count 2, and A was used longer ago than B.
  const r = run(new LFUCache(2), ['A', 'B', 'A', 'B', 'C']);
  assert.deepStrictEqual(hits(r), [false, false, true, true, false]);
  assert.deepStrictEqual(evictions(r), ['A']);
});

test('LFU: lower count loses even if it is newer than a higher-count key', () => {
  const cache = new LFUCache(2);
  const r = run(cache, ['A', 'A', 'B', 'C']);
  assert.deepStrictEqual(evictions(r), ['B']);
  // keys(): lowest frequency first, newest first inside a frequency
  assert.deepStrictEqual(cache.keys(), ['C', 'A']);
});

test('LFU: capacity 1 evicts on every new key', () => {
  const r = run(new LFUCache(1), ['A', 'A', 'B', 'A', 'B']);
  assert.deepStrictEqual(hits(r), [false, true, false, false, false]);
  assert.deepStrictEqual(evictions(r), ['A', 'B', 'A']);
});

test('LFU: capacity larger than distinct keys never evicts', () => {
  const cache = new LFUCache(5);
  const r = run(cache, ['A', 'B', 'A', 'B', 'A']);
  assert.deepStrictEqual(hits(r), [false, false, true, true, true]);
  assert.deepStrictEqual(evictions(r), []);
  assert.strictEqual(cache.size(), 2);
});

test('LFU: repeated single key hits after the first miss', () => {
  const cache = new LFUCache(3);
  const r = run(cache, ['A', 'A', 'A', 'A']);
  assert.deepStrictEqual(hits(r), [false, true, true, true]);
  assert.strictEqual(cache.size(), 1);
});

test('LFU: never exceeds capacity', () => {
  const cache = new LFUCache(3);
  for (const k of 'ABCDEFGABCDEFG') {
    cache.access(k);
    assert.ok(cache.size() <= 3);
  }
});

test('LFU: rejects invalid capacity', () => {
  assert.throws(() => new LFUCache(0));
});
