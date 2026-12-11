const test = require('node:test');
const assert = require('node:assert');
const LRUCache = require('../src/policies/LRUCache');
const { simulate } = require('../src/simulator');

test('simulate: hit rate and trace', () => {
  const res = simulate(new LRUCache(2), ['A', 'B', 'A', 'C']);
  assert.strictEqual(res.hits, 1);
  assert.strictEqual(res.misses, 3);
  assert.strictEqual(res.hitRate, 0.25);
  assert.strictEqual(res.trace[3].evicted, 'B');
  assert.deepStrictEqual(res.trace[3].cache, ['C', 'A']);
});

test('simulate: empty input', () => {
  assert.strictEqual(simulate(new LRUCache(2), []).hitRate, 0);
});
