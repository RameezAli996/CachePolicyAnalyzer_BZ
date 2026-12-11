// Registry of all policies. The API and benchmark look policies up by name here.
const FIFOCache = require('./FIFOCache');
const LRUCache = require('./LRUCache');
const LFUCache = require('./LFUCache');

const POLICIES = {
  fifo: FIFOCache,
  lru: LRUCache,
  lfu: LFUCache,
};

function createPolicy(name, capacity) {
  const Policy = POLICIES[String(name).toLowerCase()];
  if (!Policy) return null;
  return new Policy(capacity);
}

module.exports = { POLICIES, createPolicy };
