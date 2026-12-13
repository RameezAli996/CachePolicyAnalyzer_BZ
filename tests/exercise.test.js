const test = require('node:test');
const assert = require('node:assert');
const LRUCache = require('../src/policies/LRUCache');
const LFUCache = require('../src/policies/LFUCache');

// The exercise from docs/EXERCISE.md: capacity 2, sequence X, Y, X, Z, X, W.
const SEQUENCE = ['X', 'Y', 'X', 'Z', 'X', 'W'];
const run = (cache) => SEQUENCE.map((k) => cache.access(k));

test('Exercise: LRU trace matches the hand-worked answer', () => {
  const cache = new LRUCache(2);
  const r = run(cache);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, false, true, false, true, false]);
  assert.deepStrictEqual(r.map((x) => x.evicted), [null, null, null, 'Y', null, 'Z']);
  assert.deepStrictEqual(cache.keys(), ['W', 'X']);
});

test('Exercise: LFU trace matches the hand-worked answer', () => {
  const cache = new LFUCache(2);
  const r = run(cache);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, false, true, false, true, false]);
  assert.deepStrictEqual(r.map((x) => x.evicted), [null, null, null, 'Y', null, 'Z']);
  assert.deepStrictEqual(cache.keys(), ['W', 'X']);
});