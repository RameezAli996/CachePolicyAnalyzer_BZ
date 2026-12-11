// The shared contract every cache policy follows.
//
//   access(key) -> { hit: boolean, evicted: key | null }
//
// The simulator, benchmark and API only rely on this, so policies are
// interchangeable.

class CachePolicy {
  constructor(capacity) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError('capacity must be an integer >= 1');
    }
    this.capacity = capacity;
  }

  access(key) {
    throw new Error('access() not implemented');
  }

  size() {
    throw new Error('size() not implemented');
  }

  // Keys currently in the cache (used by the UI step-through view).
  // Order is policy-specific; see each policy.
  keys() {
    throw new Error('keys() not implemented');
  }
}

module.exports = CachePolicy;
