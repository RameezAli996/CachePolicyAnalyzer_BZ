'use strict';

const { recencyBiased } = require('./recencyBiased');
const { zipfian } = require('./zipfian');

const WORKLOADS = [
  {
    id: 'recency',
    name: 'Recency-biased',
    description: 'Recently requested keys are likely to be requested again.',
  },
  {
    id: 'zipfian',
    name: 'Zipfian (skewed)',
    description: 'A small set of popular keys receives most of the requests.',
  },
];

// Maps each workload id to the function that generates it.
const GENERATORS = {
  recency: recencyBiased,
  zipfian: zipfian,
};

/**
 * @param {string} id  one of the ids in WORKLOADS
 * @param {object} params  { numRequests, seed = 42, ...options }
 * @returns {string[]}  array of string keys
 */
function generateWorkload(id, { numRequests, seed = 42, ...options } = {}) {
  if (!Object.prototype.hasOwnProperty.call(GENERATORS, id)) {
    const valid = WORKLOADS.map((w) => w.id).join(', ');
    throw new Error(`Unknown workload id: "${id}". Valid ids: ${valid}`);
  }
  return GENERATORS[id](numRequests, options, seed);
}

module.exports = { WORKLOADS, generateWorkload };