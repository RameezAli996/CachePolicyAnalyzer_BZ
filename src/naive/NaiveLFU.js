const CachePolicy = require('../policies/CachePolicy');

// Naive LFU: a Map of key -> { freq, last }. "last" is a counter that grows on
// every access, so a bigger "last" means more recently used.
// Eviction scans EVERY entry to find the victim, so it is O(n).
// Rule is identical to LFUCache: lowest freq loses; ties go to the oldest "last".
class NaiveLFU extends CachePolicy {
  constructor(capacity) {
    super(capacity);
    this.entries = new Map();
    this.clock = 0;
  }

  access(key) {
    this.clock++;
    const e = this.entries.get(key);
    if (e) {
      e.freq++;
      e.last = this.clock;
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.entries.size >= this.capacity) {
      let victim = null;
      for (const [k, v] of this.entries) { // O(n) scan
        if (
          victim === null ||
          v.freq < victim.v.freq ||
          (v.freq === victim.v.freq && v.last < victim.v.last)
        ) {
          victim = { k, v };
        }
      }
      this.entries.delete(victim.k);
      evicted = victim.k;
    }
    this.entries.set(key, { freq: 1, last: this.clock });
    return { hit: false, evicted };
  }

  size() {
    return this.entries.size;
  }

  // Same order as LFUCache: lowest frequency first, newest first inside a frequency.
  keys() {
    return [...this.entries.entries()]
      .sort((a, b) => a[1].freq - b[1].freq || b[1].last - a[1].last)
      .map(([k]) => k);
  }
}

module.exports = NaiveLFU;