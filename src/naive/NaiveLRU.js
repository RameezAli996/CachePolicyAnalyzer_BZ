const CachePolicy = require('../policies/CachePolicy');

// Naive LRU: a plain array, newest first. Same eviction rule as LRUCache,
// but indexOf() scans the array, so every access is O(n).
class NaiveLRU extends CachePolicy {
  constructor(capacity) {
    super(capacity);
    this.items = [];
  }

  access(key) {
    const i = this.items.indexOf(key); // O(n) scan
    if (i !== -1) {
      this.items.splice(i, 1); // O(n) shift
      this.items.unshift(key);
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.items.length >= this.capacity) {
      evicted = this.items.pop(); // back of the array = least recently used
    }
    this.items.unshift(key);
    return { hit: false, evicted };
  }

  size() {
    return this.items.length;
  }

  // Most recently used first (same order as LRUCache).
  keys() {
    return [...this.items];
  }
}

module.exports = NaiveLRU;