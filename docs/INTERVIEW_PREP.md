# Interview preparation

Q1 (LRU walkthrough) is written by Member 1 and Q3 (LFU on stale popular keys) by Member 3.

## Q2. How does LFU avoid rescanning, and how are ties broken?

**Short answer:** LFU keeps keys in buckets grouped by use count, plus a variable `minFreq` that names the lowest count. So the eviction victim is always found by looking at one bucket, never by scanning all keys.

**Data structures (src/policies/LFUCache.js)**
- `nodes`: Map from key to its node. The node stores the key and its `freq`.
- `buckets`: Map from a frequency to a DoublyLinkedList of the nodes with that frequency. Front is the newest, back is the oldest.
- `minFreq`: the lowest frequency currently in the cache.

**On a hit** (`_promote`): unlink the node from bucket `f` (O(1), because the list is doubly linked), then add it to the front of bucket `f + 1`. If bucket `f` is now empty it is deleted, and if `f === minFreq` then `minFreq` goes up by one. That is safe because the node we just moved now lives in `f + 1`, so `f + 1` exists.

**On a miss with a full cache:** take the bucket `minFreq`, call `removeLast()` on it, delete the victim's entry from `nodes` using `victim.key`, then insert the new key with `freq = 1` and set `minFreq = 1`, because a new key always has the lowest possible count.

**Ties:** many keys can share the lowest count. Every node is added to the *front* of its bucket, so the *back* is the one used longest ago. We evict from the back, so ties go to the least recently used key in the lowest bucket.

**Complexity:** each access does a fixed number of Map operations and linked list pointer changes, so it is O(1) amortized, and the space is O(n) for capacity n. In our benchmark (benchmarks/RESULTS.md) the speedup over a scan-based version grows with cache size, as expected.

**Follow-ups I should be ready for**
- *Why "amortized"?* Single operations can cost slightly more (creating a bucket, deleting an empty one), but the average over many operations is constant.
- *Why not just scan for the minimum?* That is O(n) per eviction, which is exactly our naive version.
- *Why is `keys()` slower than `access()`?* It sorts the frequencies, so it is O(n log n) in the worst case. It is only for display and tests, not on the hot path.
- *Weak spot of LFU?* Stale popularity: an old popular key keeps a high count and is never evicted, which is why LFU lost to LRU on the recency workload in our benchmark.