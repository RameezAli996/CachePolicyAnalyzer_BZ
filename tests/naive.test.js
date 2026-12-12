const test = require('node:test');
const assert = require('node:assert');
const LRUCache = require('../src/policies/LRUCache');
const LFUCache = require('../src/policies/LFUCache');
const NaiveLRU = require('../src/naive/NaiveLRU');
const NaiveLFU = require('../src/naive/NaiveLFU');

// Small seeded random generator (mulberry32): the same seed gives the same
// numbers on every run, so a failure can always be reproduced.
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// `count` random keys such as "k0".."k14" when distinct = 15.
function randomKeys(seed, count, distinct) {
  const rng = makeRng(seed);
  const keys = [];
  for (let i = 0; i < count; i++) keys.push('k' + Math.floor(rng() * distinct));
  return keys;
}

// Feeds identical requests to the optimized and the naive cache and compares
// every single result, plus size() after each step and keys() at the end.
function assertSameBehaviour(makeFast, makeNaive, label) {
  for (const capacity of [1, 2, 3, 5, 10]) {
    for (const seed of [1, 2, 3, 4, 5]) {
      const keys = randomKeys(seed, 2000, 15);
      const fast = makeFast(capacity);
      const naive = makeNaive(capacity);
      keys.forEach((k, i) => {
        const where = `${label}: capacity ${capacity}, seed ${seed}, request ${i} (${k})`;
        assert.deepStrictEqual(naive.access(k), fast.access(k), where);
        assert.strictEqual(naive.size(), fast.size(), where);
      });
      assert.deepStrictEqual(
        naive.keys(),
        fast.keys(),
        `${label}: final keys differ (capacity ${capacity}, seed ${seed})`
      );
    }
  }
}

test('NaiveLRU gives identical hits and evictions to LRUCache', () => {
  assertSameBehaviour((c) => new LRUCache(c), (c) => new NaiveLRU(c), 'LRU');
});

test('NaiveLFU gives identical hits and evictions to LFUCache', () => {
  assertSameBehaviour((c) => new LFUCache(c), (c) => new NaiveLFU(c), 'LFU');
});