const CachePolicy = require('./CachePolicy');

// TODO (Member 2): implement LFU in O(1) amortized.
//  - map: key -> { freq, node }
//  - buckets: freq -> doubly linked list of keys (reuse ../structures/DoublyLinkedList)
//  - minFreq: lowest frequency currently in the cache
//  - tie-break: evict the least recently used among the keys with minFreq
// Must follow the contract: access(key) -> { hit, evicted }, size(), keys().
class LFUCache extends CachePolicy {
  access(key) {
    throw new Error('LFUCache not implemented yet');
  }
}

module.exports = LFUCache;
