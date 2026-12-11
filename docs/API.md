# API Contract

Base URL (local): `http://localhost:3000`
All requests and responses are JSON. Send `Content-Type: application/json` on POST requests.

| Endpoint | Status | Purpose |
|---|---|---|
| `GET /health` | Implemented | Is the server up? |
| `GET /policies` | Implemented | List supported policies |
| `POST /simulate` | Implemented | Run one policy over a key sequence, get a step-by-step trace |
| `GET /workloads` | Planned | List available workload generators |
| `POST /benchmark` | Planned | Run all policies on a generated workload, get hit rates |

The UI can be built against the **planned** endpoints now. The response shapes below are the agreement; the backend will match them.

---

## Errors (all endpoints)

Every error is JSON with a single `error` message.

```json
{ "error": "capacity must be an integer between 1 and 100000" }
```

| Status | Meaning |
|---|---|
| 400 | Bad input (invalid policy, capacity, keys, or malformed JSON) |
| 404 | Unknown route |
| 413 | Request body too large |
| 501 | Policy not implemented yet (currently LFU, until it is merged) |
| 500 | Unexpected server error |

---

## GET /health

Response `200`:
```json
{ "status": "ok" }
```

## GET /policies

Response `200`:
```json
{ "policies": ["fifo", "lru", "lfu"] }
```

---

## POST /simulate

Runs **one** policy over a sequence of keys and returns what happened at every step. Use this for the step-through view in the UI.

### Request

```json
{
  "policy": "lru",
  "capacity": 2,
  "keys": ["A", "B", "A", "C"]
}
```

| Field | Type | Rules |
|---|---|---|
| `policy` | string | `"fifo"`, `"lru"` or `"lfu"` (case-insensitive) |
| `capacity` | integer | 1 to 100000 |
| `keys` | array | up to 100000 items; each a string or number. Numbers are treated as strings (`1` and `"1"` are the same key). Empty array is allowed. |

### Response `200`

```json
{
  "policy": "lru",
  "capacity": 2,
  "total": 4,
  "hits": 1,
  "misses": 3,
  "hitRate": 0.25,
  "trace": [
    { "key": "A", "hit": false, "evicted": null, "cache": ["A"] },
    { "key": "B", "hit": false, "evicted": null, "cache": ["B", "A"] },
    { "key": "A", "hit": true,  "evicted": null, "cache": ["A", "B"] },
    { "key": "C", "hit": false, "evicted": "B",  "cache": ["C", "A"] }
  ]
}
```

| Field | Meaning |
|---|---|
| `hitRate` | `hits / total`, a number from 0 to 1 (multiply by 100 for a percentage). `0` when `keys` is empty. |
| `trace[i].key` | The key requested at step `i` |
| `trace[i].hit` | `true` if the key was already in the cache |
| `trace[i].evicted` | The key removed to make room, or `null` |
| `trace[i].cache` | Keys in the cache **after** this step. Order is policy-specific: LRU is most recent first, FIFO is newest first. |

### Example (PowerShell)

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/simulate -ContentType "application/json" -Body '{"policy":"lru","capacity":2,"keys":["A","B","A","C"]}' | ConvertTo-Json -Depth 5
```

### Example (browser / React)

```js
const res = await fetch('http://localhost:3000/simulate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ policy: 'lru', capacity: 2, keys: ['A', 'B', 'A', 'C'] }),
});
const data = await res.json();
if (!res.ok) throw new Error(data.error);
```

---

## GET /workloads  (planned)

Lists the workload generators the benchmark can use.

### Response `200`

```json
{
  "workloads": [
    {
      "id": "recency",
      "name": "Recency-biased",
      "description": "Recently requested keys are likely to be requested again."
    },
    {
      "id": "zipfian",
      "name": "Zipfian (skewed)",
      "description": "A small set of popular keys receives most of the requests."
    }
  ]
}
```

---

## POST /benchmark  (planned)

Generates a workload, runs **all three policies** on the same sequence, and returns their hit rates. Using the same sequence for every policy makes the comparison fair.

### Request

```json
{
  "workload": "zipfian",
  "capacity": 100,
  "numRequests": 10000,
  "seed": 42
}
```

| Field | Type | Rules |
|---|---|---|
| `workload` | string | an `id` from `GET /workloads` |
| `capacity` | integer | 1 to 100000 |
| `numRequests` | integer | 1 to 100000 |
| `seed` | integer | optional, default `42`. Same seed gives the same sequence, so results are repeatable. |

### Response `200`

```json
{
  "workload": "zipfian",
  "capacity": 100,
  "numRequests": 10000,
  "seed": 42,
  "results": [
    { "policy": "fifo", "hits": 4120, "misses": 5880, "hitRate": 0.412 },
    { "policy": "lru",  "hits": 5010, "misses": 4990, "hitRate": 0.501 },
    { "policy": "lfu",  "hits": 6230, "misses": 3770, "hitRate": 0.623 }
  ],
  "best": "lfu"
}
```

The numbers above are **illustrative only**, not real measurements. `results` always lists `fifo`, `lru`, `lfu` in that order, which makes it easy to draw a bar chart. `best` is the policy with the highest `hitRate`.

---

## Notes for the UI developer

- Show `hitRate` as a percentage: `(hitRate * 100).toFixed(1) + '%'`.
- Always check `res.ok` and show `data.error` to the user when it is `false`.
- While the real `/benchmark` is not ready, use the example response above as mock data so UI work is not blocked.
- Until LFU is merged, `/simulate` with `"policy": "lfu"` returns `501`. Handle this case in the UI.
