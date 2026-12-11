const CachePolicy = require('./CachePolicy');
const { Node, DoublyLinkedList } = require('../structures/DoublyLinkedList');

// FIFO: hashmap (key -> node) + queue (linked list).
// New keys go to the front; the oldest key sits at the back and is evicted.
// A hit does NOT change the order. That is the whole difference from LRU.
class FIFOCache extends CachePolicy {
  constructor(capacity) {
    super(capacity);
    this.map = new Map();
    this.list = new DoublyLinkedList();
  }

  access(key) {
    if (this.map.has(key)) {
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.map.size >= this.capacity) {
      const oldest = this.list.removeLast();
      this.map.delete(oldest.key);
      evicted = oldest.key;
    }

    const node = new Node(key);
    this.list.addToFront(node);
    this.map.set(key, node);
    return { hit: false, evicted };
  }

  size() {
    return this.map.size;
  }

  // Newest first, oldest last.
  keys() {
    const out = [];
    for (let n = this.list.head.next; n !== this.list.tail; n = n.next) out.push(n.key);
    return out;
  }
}

module.exports = FIFOCache;
