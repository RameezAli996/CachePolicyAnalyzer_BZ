const CachePolicy = require('./CachePolicy');
const { Node, DoublyLinkedList } = require('../structures/DoublyLinkedList');

// LRU: hashmap (key -> node) + doubly linked list.
// Front = most recently used, back = least recently used.
// Hit  -> move node to front.
// Miss -> if full, evict node at back; add new node at front.
// All steps are O(1).
class LRUCache extends CachePolicy {
  constructor(capacity) {
    super(capacity);
    this.map = new Map();
    this.list = new DoublyLinkedList();
  }

  access(key) {
    const existing = this.map.get(key);
    if (existing) {
      this.list.moveToFront(existing);
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.map.size >= this.capacity) {
      const lru = this.list.removeLast();
      this.map.delete(lru.key);
      evicted = lru.key;
    }

    const node = new Node(key);
    this.list.addToFront(node);
    this.map.set(key, node);
    return { hit: false, evicted };
  }

  size() {
    return this.map.size;
  }

  // Most recently used first.
  keys() {
    const out = [];
    for (let n = this.list.head.next; n !== this.list.tail; n = n.next) out.push(n.key);
    return out;
  }
}

module.exports = LRUCache;
