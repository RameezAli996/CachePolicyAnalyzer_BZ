const CachePolicy = require('./CachePolicy');
const { Node, DoublyLinkedList } = require('../structures/DoublyLinkedList');

// LFU: evict the key used the fewest times.
// Tie-break: among keys with the same count, evict the least recently used.
class LFUCache extends CachePolicy {
  constructor(capacity) {
    super(capacity);
    this.nodes = new Map();   // key  -> node (node.freq holds its use count)
    this.buckets = new Map(); // freq -> DoublyLinkedList of nodes with that count
    this.minFreq = 0;         // lowest count currently in the cache
  }

  // Returns the list for this frequency, creating it if it doesn't exist yet.
  _bucket(freq) {
    if (!this.buckets.has(freq)) this.buckets.set(freq, new DoublyLinkedList());
    return this.buckets.get(freq);
  }

  // A list is empty when the head sentinel points straight at the tail sentinel.
  _isEmpty(list) {
    return list.head.next === list.tail;
  }

  // Move a node from its bucket to the next one up (freq + 1).
  _promote(node) {
    const oldList = this.buckets.get(node.freq);
    oldList.remove(node);
    if (this._isEmpty(oldList)) {
      this.buckets.delete(node.freq);
      if (this.minFreq === node.freq) this.minFreq++;
    }
    node.freq++;
    this._bucket(node.freq).addToFront(node);
  }

  access(key) {
    const existing = this.nodes.get(key);
    if (existing) {
      this._promote(existing);
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.nodes.size >= this.capacity) {
      const list = this.buckets.get(this.minFreq);
      const victim = list.removeLast();
      if (this._isEmpty(list)) this.buckets.delete(this.minFreq);
      this.nodes.delete(victim.key);
      evicted = victim.key;
    }

    const node = new Node(key);
    node.freq = 1;
    this._bucket(1).addToFront(node);
    this.nodes.set(key, node);
    this.minFreq = 1;
    return { hit: false, evicted };
  }

  size() {
    return this.nodes.size;
  }

  // Lowest frequency first; most recently used first within each frequency.
  keys() {
    const out = [];
    for (const freq of [...this.buckets.keys()].sort((a, b) => a - b)) {
      const list = this.buckets.get(freq);
      for (let node = list.head.next; node !== list.tail; node = node.next) {
        out.push(node.key);
      }
    }
    return out;
  }
}

module.exports = LFUCache;
