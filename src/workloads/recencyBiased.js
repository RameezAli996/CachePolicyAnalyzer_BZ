'use strict';

const { mulberry32 } = require('./rng');

/**
 * Recency-biased workload.
 * With probability p, re-request one of the last k requested keys.
 * Otherwise request a brand-new key. New keys keep arriving, so the
 * "hot" set drifts and old popular keys go cold.
 *
 * @param {number} n        how many requests to generate
 * @param {object} options  { p = 0.85, k = 30 } (defaults are a starting point; we tune later)
 * @param {number} seed     makes the output repeatable
 * @returns {string[]}      array of n string keys
 */
function recencyBiased(n, options = {}, seed = 42) {
  const { p = 0.85, k = 30 } = options;

  if (!Number.isInteger(n) || n < 0) throw new Error('n must be a non-negative integer');
  if (typeof p !== 'number' || p < 0 || p > 1) throw new Error('p must be a number between 0 and 1');
  if (!Number.isInteger(k) || k < 1) throw new Error('k must be a positive integer');

  const rand = mulberry32(seed);
  const keys = [];
  let nextId = 0;

  for (let i = 0; i < n; i++) {
    if (keys.length > 0 && rand() < p) {
      // revisit: pick one of the last `k` requests
      const windowSize = Math.min(k, keys.length);
      const offset = Math.floor(rand() * windowSize);
      keys.push(keys[keys.length - 1 - offset]);
    } else {
      // new key, never seen before
      keys.push(`k${nextId}`);
      nextId++;
    }
  }

  return keys;
}

module.exports = { recencyBiased };