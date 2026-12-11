const test = require('node:test');
const assert = require('node:assert');
const LFUCache = require('../src/policies/LFUCache');

const run = (cache, keys) => keys.map((k) => cache.access(k));
const SKIP = 'Member 2: remove skip once LFUCache is implemented';

test('LFU: Example 2 (A,A,A,B,C,D, cap 2) evicts B then C', { skip: SKIP }, () => {
  const r = run(new LFUCache(2), ['A', 'A', 'A', 'B', 'C', 'D']);
  assert.deepStrictEqual(r.map((x) => x.hit), [false, true, true, false, false, false]);
  assert.deepStrictEqual(r.map((x) => x.evicted).filter((e) => e !== null), ['B', 'C']);
});
