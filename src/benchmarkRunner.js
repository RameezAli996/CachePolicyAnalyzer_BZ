// Runs FIFO, LRU and LFU on the SAME key list and compares hit rates.
// Using one list for every policy is what makes the comparison fair.

const { createPolicy } = require('./policies');

const POLICY_ORDER = ['fifo', 'lru', 'lfu'];

function runBenchmark(keys, capacity) {
  const total = keys.length;

  const results = POLICY_ORDER.map((name) => {
    const cache = createPolicy(name, capacity); // fresh, empty cache per policy
    let hits = 0;
    for (const key of keys) {
      if (cache.access(key).hit) hits++;
    }
    return {
      policy: name,
      hits,
      misses: total - hits,
      hitRate: total === 0 ? 0 : hits / total,
    };
  });

  // Several policies can tie (for example FIFO and LRU when the cache is large),
  // so we return every policy that has the top hit rate.
  const top = Math.max(...results.map((r) => r.hitRate));
  const bestPolicies = results.filter((r) => r.hitRate === top).map((r) => r.policy);

  return { results, best: bestPolicies[0], bestPolicies };
}

module.exports = { runBenchmark, POLICY_ORDER };
