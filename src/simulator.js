// Runs one policy over a list of keys and records what happened.
// Works with any class that follows the CachePolicy contract.

function simulate(policy, keys) {
  const trace = [];
  let hits = 0;

  for (const key of keys) {
    const { hit, evicted } = policy.access(key);
    if (hit) hits++;
    trace.push({ key, hit, evicted, cache: policy.keys() });
  }

  const total = keys.length;
  return {
    total,
    hits,
    misses: total - hits,
    hitRate: total === 0 ? 0 : hits / total,
    trace,
  };
}

// Faster variant for big benchmarks: skips building the per-step trace.
function hitRateOnly(policy, keys) {
  let hits = 0;
  for (const key of keys) if (policy.access(key).hit) hits++;
  return keys.length === 0 ? 0 : hits / keys.length;
}

module.exports = { simulate, hitRateOnly };
