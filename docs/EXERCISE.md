# Exercise: LRU vs LFU on X, Y, X, Z, X, W (capacity 2)

I worked out both traces by hand first, then checked them with code
(tests/exercise.test.js).

## LRU (cache shown newest first)

| Step | Request | Result | Evicted | Cache after |
|---|---|---|---|---|
| 1 | X | miss | none | X |
| 2 | Y | miss | none | Y, X |
| 3 | X | hit | none | X, Y |
| 4 | Z | miss | Y | Z, X |
| 5 | X | hit | none | X, Z |
| 6 | W | miss | Z | W, X |

Hits: 2 of 6 (33.3%). Evictions in order: Y, then Z.

## LFU (counts in brackets)

| Step | Request | Result | Evicted | Cache after |
|---|---|---|---|---|
| 1 | X | miss | none | X(1) |
| 2 | Y | miss | none | X(1), Y(1) |
| 3 | X | hit | none | X(2), Y(1) |
| 4 | Z | miss | Y | X(2), Z(1) |
| 5 | X | hit | none | X(3), Z(1) |
| 6 | W | miss | Z | X(3), W(1) |

Hits: 2 of 6 (33.3%). Evictions in order: Y, then Z.

## Which key survives longest, and why

X survives longest under both policies.

- Under LRU, X is re-requested at steps 3 and 5, so every time an eviction
  is needed, X is the most recently used key and the victim is the other one.
- Under LFU, X reaches count 2 at step 3 and count 3 at step 5, while Y, Z
  and W only ever have count 1, so the lowest-count key is always the other one.

## What this shows

On this sequence both policies give the same hits and evictions, because X
is both the most recent and the most frequent key whenever an eviction is
needed. Compare spec Example 2 (A, A, A, B, C, D): there A stops being
recent, so LRU evicts A, but A has the highest count, so LFU keeps it. The
policies only differ when "recent" and "frequent" point at different keys.
That is why our benchmark needs a recency-biased workload (LRU wins) and a
Zipfian workload (LFU wins).