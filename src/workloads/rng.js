'use strict';

/**
 * mulberry32: a tiny seeded random number generator.
 * Same seed in -> exactly the same sequence of numbers out.
 * Returns a function; each call gives a number in [0, 1).
 */
function mulberry32(seed) {
  if (!Number.isFinite(seed)) {
    throw new Error('seed must be a finite number');
  }
  let a = seed >>> 0; // force the seed into an unsigned 32-bit integer

  return function next() {
    a = (a + 0x6d2b79f5) >>> 0; // move the internal state forward
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); // scramble the bits
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // scale to [0, 1)
  };
}

module.exports = { mulberry32 };