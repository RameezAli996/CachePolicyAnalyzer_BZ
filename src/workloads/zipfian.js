'use strict';

const { mulberry32 } = require('./rng');

/**
 * Zipfian (skewed) workload.
 * Key at rank r (r = 1, 2, 3, ...) is requested with weight 1 / r^s,
 * so a few keys get most of the requests.
 *
 * @param {number} n        how many requests to generate
 * @param {object} options  { universe = 1000, s = 1.1 }
 * @param {number} seed     makes the output repeatable
 * @returns {string[]}      array of n string keys
 */
function zipfian(n, options = {}, seed = 42) {
  const { universe = 1000, s = 1.1 } = options;

  if (!Number.isInteger(n) || n < 0) throw new Error('n must be a non-negative integer');
  if (!Number.isInteger(universe) || universe < 1) throw new Error('universe must be a positive integer');
  if (typeof s !== 'number' || !Number.isFinite(s) || s <= 0) throw new Error('s must be a positive number');

  // Step 1: cumulative probabilities (a running total of the weights).
  const cdf = new Array(universe);
  let total = 0;
  for (let i = 0; i < universe; i++) {
    total += 1 / Math.pow(i + 1, s);
    cdf[i] = total;
  }
  for (let i = 0; i < universe; i++) {
    cdf[i] /= total; // scale so the last value is 1
  }
  cdf[universe - 1] = 1; // guard against tiny floating-point error

  // Step 2: binary search for the first index whose cdf value is >= u.
  function pick(u) {
    let lo = 0;
    let hi = universe - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] >= u) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  const rand = mulberry32(seed);
  const keys = new Array(n);
  for (let i = 0; i < n; i++) {
    keys[i] = `k${pick(rand())}`;
  }
  return keys;
}

module.exports = { zipfian };