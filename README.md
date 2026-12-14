# CachePolicyAnalyzer

**A comparative study of FIFO, LRU and LFU cache eviction policies using interactive simulation, synthetic workloads and performance benchmarks.**

CachePolicyAnalyzer demonstrates how different cache eviction strategies behave under different access patterns. It combines a Node.js backend with an interactive React frontend to simulate cache operations, visualize evictions and compare benchmark results.

**Project scenario:** A CDN edge cache serving video thumbnails, similar to a streaming platform. The cache has limited capacity, and when it becomes full, an eviction policy decides which cached item should be removed to make room for a new request.

## Live Application

| Component | Link |
|---|---|
| **Frontend Application** | [CachePolicyAnalyzer](https://cache-policy-analyzer-theta.vercel.app/) |
| **Backend API** | [Render Backend](https://cachepolicyanalyzer-bz.onrender.com) |
| **API Health Check** | [Health Endpoint](https://cachepolicyanalyzer-bz.onrender.com/health) |
| **GitHub Repository** | [CachePolicyAnalyzer](https://github.com/PM-Chaitanya-Teja/CachePolicyAnalyzer_BZ) |
| **Demo Video** | Recording pending |

> **Note:** The backend is hosted on Render's free tier and may sleep after inactivity. The first request after a period of inactivity can take approximately 30–60 seconds. Open the health endpoint before a live demonstration to allow the service to wake up.

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Cache Eviction Algorithms](#2-cache-eviction-algorithms)
3. [Workload Generation](#3-workload-generation)
4. [Benchmark Results](#4-benchmark-results)
5. [Trade-offs and Findings](#5-trade-offs-and-findings)
6. [System Architecture](#6-system-architecture)
7. [Application Features](#7-application-features)
8. [API Documentation](#8-api-documentation)
9. [Installation and Setup](#9-installation-and-setup)
10. [Project Structure](#10-project-structure)
11. [Testing](#11-testing)
12. [Deployment](#12-deployment)
13. [Screenshots](#13-screenshots)
14. [Limitations and Future Improvements](#14-limitations-and-future-improvements)
15. [Team Contributions](#15-team-contributions)

---

## 1. Problem Statement

A cache is a small, fast storage layer that keeps frequently or recently accessed data so that the original, slower data source does not need to be accessed repeatedly.

However, cache capacity is limited. When the cache is full and a new item needs to be inserted, an existing item must be removed.

The rule used to select that item is called a **cache eviction policy**.

Different policies make different decisions based on insertion order, recent usage or access frequency. These decisions directly affect the cache hit rate.

### Project Objectives

This project implements and compares three cache eviction policies:

- **FIFO (First In, First Out)**
- **LRU (Least Recently Used)**
- **LFU (Least Frequently Used)**

The comparison focuses on two aspects:

1. **Cache efficiency:** Comparing hit rates under different request patterns.
2. **Execution performance:** Comparing optimized O(1) implementations against deliberately naive O(n) implementations.

The central finding is that **no single cache eviction policy performs best for every workload**.

LRU performs well when recently accessed keys are likely to be requested again, while LFU performs well when a small set of keys remains consistently popular.

---

## 2. Cache Eviction Algorithms

All three policies follow a common interface so that the simulator and benchmark runner can work with them consistently.

```javascript
policy.access(key);
// Returns: { hit: boolean, evicted: key | null }

policy.size();
// Returns the number of keys currently cached.

policy.keys();
// Returns the keys currently cached.
```

### Algorithm Comparison

| Policy | Eviction Strategy | Data Structures | Time per Access | Space |
|---|---|---|---|---|
| **FIFO** | Removes the earliest inserted key | HashMap + Queue / Linked List | O(1) | O(n) |
| **LRU** | Removes the least recently used key | HashMap + Doubly Linked List | O(1) | O(n) |
| **LFU** | Removes the least frequently used key | HashMap + Frequency Buckets | O(1) amortized | O(n) |

### 2.1 FIFO — First In, First Out

FIFO removes the key that entered the cache earliest, regardless of how frequently or recently it has been accessed.

**How it works:**

- Newly inserted keys are added to the front of a linked list.
- The oldest key stays at the back.
- On a cache hit, the order does not change.
- When the cache is full, the key at the back is evicted.

**Limitation:** FIFO does not consider usage. A frequently accessed key can still be removed simply because it was inserted earlier.

### 2.2 LRU — Least Recently Used

LRU removes the key that has not been accessed for the longest time.

**Data structures:**
- HashMap for locating cache entries.
- Doubly linked list for maintaining usage order.

The front of the list represents the Most Recently Used (MRU) key, while the back represents the Least Recently Used (LRU) key.

**How it works:**

- **Cache hit:** Move the accessed node to the front.
- **Cache miss:** Insert the new key at the front.
- **Full cache:** Remove the node at the back before inserting the new key.

A doubly linked list allows nodes to be removed from the middle in O(1) time using their previous and next pointers.

### 2.3 LFU — Least Frequently Used

LFU removes the key with the lowest access frequency.

**Data structures:**
- HashMap for key lookup.
- Frequency buckets containing doubly linked lists.
- A `minFreq` variable to track the lowest frequency currently present.

**How it works:**

- **Cache hit:** Move the accessed key from frequency bucket `f` to bucket `f + 1`.
- If the previous frequency bucket becomes empty and its frequency was `minFreq`, update `minFreq`.
- **Cache miss:** Insert the new key into frequency bucket 1.
- **Full cache:** Evict a key from the `minFreq` bucket.

**Tie-breaking:** When multiple keys have the same lowest frequency, the least recently used key within that frequency bucket is evicted.

This combination of frequency tracking and recency-based tie-breaking allows LFU to perform operations in amortized O(1) time.

### Worked Examples (Capacity = 2)

| Request Sequence | LRU | FIFO |
|---|---|---|
| A, B, A, C | Evicts B | Evicts A |

For the sequence `A, B, A, C`, FIFO removes A because it was inserted first, whereas LRU protects A because it was recently accessed.

LFU behaves differently because it considers access frequency rather than only insertion order or recency.

---

## 3. Workload Generation

A workload is a sequence of cache requests represented by keys.

To compare policies fairly, all three policies receive the same generated request sequence for a given benchmark.

The workload generators use seeded randomness so that experiments can be reproduced using the same seed and configuration.

### 3.1 Recency-Biased Workload

This workload models request patterns where recently accessed keys are more likely to be requested again.

- A recently requested key is selected again with a probability of `0.85`.
- Otherwise, a new key is introduced.
- The recent working set contains up to 30 keys.
- The popular working set shifts over time.

**Configuration:**

| Parameter | Value |
|---|---|
| Probability (`p`) | 0.85 |
| Recent working-set size (`k`) | 30 |
| Random seed | 42 |
| Requests | 100,000 |

**Expected behavior:** LRU should perform well because it retains recently accessed keys and naturally removes older, less relevant entries.

### 3.2 Zipfian Workload

The Zipfian workload models skewed access patterns in which a small number of keys receive a large proportion of requests.

The probability of requesting a key ranked `i` is proportional to:

\[
P(i) \propto \frac{1}{i^s}
\]

A higher-ranked key is more likely to be requested than a lower-ranked key.

**Configuration:**

| Parameter | Value |
|---|---|
| Key universe | 1,000 |
| Exponent (`s`) | 1.1 |
| Random seed | 42 |
| Requests | 100,000 |

**Expected behavior:** LFU should perform well because frequently requested keys accumulate higher access counts and are less likely to be evicted.

### 3.3 Speed Benchmark Workload

The speed benchmark uses a separate Zipfian workload with a larger key universe to create frequent cache evictions.

| Parameter | Value |
|---|---|
| Key universe | 50,000 |
| Exponent (`s`) | 0.5 |
| Distinct requested keys | 39,086 |
| Timing method | Median of 5 runs after warm-up |

This workload is used to compare optimized implementations against naive O(n) implementations.

---

## 4. Benchmark Results

The benchmark evaluates all three cache policies using identical request sequences.

The results below use:

- Capacity: 50
- Requests: 100,000
- Random seed: 42

Full benchmark output is available in [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md).

### 4.1 Cache Hit Rate Comparison

| Workload | FIFO | LRU | LFU | Best Performing Policy |
|---|---:|---:|---:|---|
| Recency-biased | 84.92% | **85.08%** | 18.03% | LRU |
| Zipfian | 50.46% | 56.48% | **65.25%** | LFU |

**Key observations:**

- On the recency-biased workload, LRU achieves 85.08%, slightly ahead of FIFO at 84.92%.
- LFU achieves only 18.03% on the recency-biased workload because older popularity can remain influential even after access patterns change.
- On the Zipfian workload, LFU achieves the highest hit rate at 65.25%.
- LRU achieves 56.48%, while FIFO achieves 50.46% on the Zipfian workload.

The difference between LRU and LFU is approximately 67.04 percentage points on the recency-biased workload.

On the Zipfian workload, LFU leads LRU by approximately 8.77 percentage points.

**Conclusion:** No single policy wins across both workloads.

### 4.2 Execution Speed: Optimized vs Naive Implementations

The project also compares optimized O(1) cache implementations against deliberately naive O(n) implementations.

The naive implementations scan cached keys to identify eviction candidates. They are included for performance comparison, not as production implementations.

The benchmark verifies that optimized and naive implementations produce identical hit and eviction counts across all six speed comparisons.

| Policy | Capacity | Optimized | Naive | Speedup |
|---|---:|---:|---:|---:|
| LRU | 100 | 14.7 ms | 52.8 ms | 3.6x |
| LFU | 100 | 30.8 ms | 137.0 ms | 4.4x |
| LRU | 1,000 | 17.7 ms | 297.8 ms | 16.9x |
| LFU | 1,000 | 21.5 ms | 1,148.9 ms | 53.4x |
| LRU | 10,000 | 18.6 ms | 6,430.7 ms | **346.5x** |
| LFU | 10,000 | 55.5 ms | 17,910.7 ms | **323.0x** |

**Benchmark environment:**

| Component | Specification |
|---|---|
| Processor | Intel Core i5-1235U |
| Logical cores | 12 |
| RAM | 15.7 GB |
| Operating System | Windows 11 Home |
| Node.js | v24.20.0 |

**Observation:** The naive implementations become significantly slower as cache capacity increases because they scan entries during eviction. The optimized implementations avoid these repeated scans.

> Execution times depend on the machine and runtime environment. Speedup ratios are more useful for comparison than absolute execution times. Hit rates are independent of the machine.

---

## 5. Trade-offs and Findings

The benchmark results demonstrate that cache eviction policies should be selected according to the expected access pattern.

### LRU
- Performs well on recency-biased workloads.
- Quickly adapts when the working set shifts.
- Can perform poorly during scans of one-time requests because they may displace useful cached entries.

### LFU
- Performs well when a small group of keys remains consistently popular.
- Protects frequently accessed keys from being displaced by occasional requests.
- Can suffer from stale popularity when previously popular keys become inactive.
- Requires more bookkeeping than FIFO and LRU.

### FIFO
- Simple to implement and understand.
- Does not require tracking access recency or frequency.
- Ignores cache hits when determining eviction order.
- Can evict useful keys simply because they were inserted earlier.

### Overall Findings

1. LRU performs best on the recency-biased workload.
2. LFU performs best on the Zipfian workload.
3. FIFO remains competitive with LRU on the recency-biased workload in this particular benchmark.
4. Optimized O(1) implementations provide substantial speed improvements over naive O(n) implementations at larger capacities.
5. There is no universally optimal eviction policy for every workload.

---

## 6. System Architecture

CachePolicyAnalyzer uses a modular backend architecture and a React-based frontend.

### Architecture Overview

```text
                 Request Workloads
                        |
                        v
              Cache Policy Implementations
                  /      |      \
                 /       |       \
               FIFO     LRU      LFU
                 \       |       /
                  \      |      /
                        v
                  Simulator Engine
                        |
                        v
                 Benchmark Runner
                        |
                        v
                  Express REST API
                        |
                        v
                   React Frontend
                    /         \
                   /           \
              Simulator     Benchmark
```

### Backend

The backend is responsible for:

- Implementing cache eviction policies.
- Generating seeded workloads.
- Running cache simulations.
- Producing step-by-step execution traces.
- Executing benchmark comparisons.
- Exposing REST API endpoints.

### Frontend

The React frontend provides:

- Interactive cache simulation.
- Step-by-step visualization.
- Request timeline and playback controls.
- Cache hit and miss indicators.
- Eviction visualization.
- Benchmark comparison charts and tables.
- Backend connection status.

---

## 7. Application Features

### 7.1 Interactive Cache Simulator

The simulator allows users to experiment with FIFO, LRU and LFU using custom request sequences and cache capacities.

Features include:

- Select a cache eviction policy.
- Set cache capacity.
- Enter custom request sequences.
- Load example request sequences.
- Execute simulations through the backend.
- View cache contents after each request.
- Identify cache hits and misses.
- Observe evicted keys.
- Understand each operation through step explanations.

### 7.2 Step-by-Step Playback

The simulator includes interactive playback controls:

- Previous step.
- Next step.
- Play and Pause.
- Reset.
- Adjustable playback speed.
- Direct navigation through the request timeline.

Users can observe how the cache changes after each request rather than only seeing the final result.

### 7.3 Cache Visualization

The cache visualization displays:

- Current cache contents.
- Selected eviction policy.
- Cache capacity and request progress.
- Current operation status.
- Hit and miss indicators.
- Eviction information.

### 7.4 Benchmark Dashboard

The benchmark page allows users to compare FIFO, LRU and LFU across different workloads.

It presents:

- Cache hit-rate comparisons.
- Policy performance charts.
- Benchmark result tables.
- Best-performing policy indicators.
- Tie indicators where applicable.
- Comparative results for different workloads.

### 7.5 Responsive Interface

The frontend uses a dark developer-tool-inspired interface and adapts to desktop, tablet and mobile screen sizes.

### 7.6 Backend Connection Status

The application checks backend availability and displays its connection status so users can identify when the API is unavailable or waking up.

---

## 8. API Documentation

The backend exposes REST API endpoints through Express.

**Live Base URL:**

```text
https://cachepolicyanalyzer-bz.onrender.com
```

**Local Base URL:**

```text
http://localhost:3000
```

### Available Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Checks backend availability |
| GET | `/policies` | Lists supported cache policies |
| GET | `/workloads` | Lists available workload generators |
| POST | `/simulate` | Runs a cache simulation and returns a step-by-step trace |
| POST | `/benchmark` | Runs all three policies against the same generated workload |

### Example: Benchmark Request

```bash
curl -X POST https://cachepolicyanalyzer-bz.onrender.com/benchmark \
  -H "Content-Type: application/json" \
  -d '{"workload":"zipfian","capacity":50,"numRequests":100000,"seed":42}'
```

### Simulation

The `/simulate` endpoint executes a selected cache policy against a provided sequence of keys.

The response includes information such as:

- Policy used.
- Cache capacity.
- Total requests.
- Cache hits and misses.
- Hit rate.
- Step-by-step trace.
- Evicted key, when applicable.
- Cache contents after each request.

### Error Handling

The API returns JSON error responses for invalid requests and server errors.

Example:

```json
{
  "error": "message"
}
```

Detailed request and response structures are documented in [`docs/API.md`](docs/API.md).

---

## 9. Installation and Setup

### Prerequisites

- Node.js 18 or newer.
- npm.
- Git.

### Clone the Repository

```bash
git clone https://github.com/PM-Chaitanya-Teja/CachePolicyAnalyzer_BZ.git
cd CachePolicyAnalyzer_BZ
```

### Install Backend Dependencies

```bash
npm install
```

### Start the Backend

```bash
npm start
```

The backend runs locally at:

```text
http://localhost:3000
```

### Run Backend Tests

```bash
npm test
```

### Run Benchmarks

```bash
node benchmarks/run.js
```

The speed benchmark includes deliberately naive implementations and may take a few minutes to complete.

### Start the Frontend

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

Vite displays the local frontend development URL in the terminal.

### Configure the Backend URL

The frontend uses the `VITE_API_URL` environment variable to determine the backend API address.

The example configuration is available in:

```text
client/.env.example
```

To use the local backend, create a `client/.env` file containing:

```env
VITE_API_URL=http://localhost:3000
```

For the deployed frontend, the environment variable is configured in Vercel:

```env
VITE_API_URL=https://cachepolicyanalyzer-bz.onrender.com
```

> `VITE_` environment variables are exposed to the browser. Do not store private API keys, passwords or secret credentials in them.

---

## 10. Project Structure

```text
CachePolicyAnalyzer_BZ/
│
├── src/
│   ├── policies/
│   │   ├── FIFOCache
│   │   ├── LRUCache
│   │   ├── LFUCache
│   │   ├── CachePolicy
│   │   └── index.js
│   │
│   ├── structures/
│   │   └── DoublyLinkedList
│   │
│   ├── workloads/
│   │   ├── Recency-biased generator
│   │   └── Zipfian generator
│   │
│   ├── naive/
│   │   ├── Naive LRU
│   │   └── Naive LFU
│   │
│   ├── simulator.js
│   ├── benchmarkRunner.js
│   ├── app.js
│   └── server.js
│
├── benchmarks/
│   ├── run.js
│   └── RESULTS.md
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── tests/
│
├── docs/
│   ├── API.md
│   ├── EXERCISE.md
│   └── INTERVIEW_PREP.md
│
├── package.json
└── README.md
```

---

## 11. Testing

The backend uses Node.js's built-in test runner (`node:test`).

Run the complete test suite:

```bash
npm test
```

The tests cover:

- FIFO, LRU and LFU cache operations.
- Cache eviction behavior.
- LRU and LFU tie-breaking behavior.
- Capacity-one edge cases.
- Repeated requests.
- Workloads and seeded randomness.
- API input validation.
- Error handling.
- Equivalence between optimized and naive implementations.
- Workload requirements demonstrating different policy strengths.

The workload requirement tests help ensure that the selected workloads continue to demonstrate the intended differences between LRU and LFU.

---

## 12. Deployment

The application is deployed as two separate services.

### Backend — Render

The Node.js and Express backend is hosted on Render.

| Setting | Value |
|---|---|
| Platform | Render |
| Build Command | `npm install` |
| Start Command | `npm start` |
| API URL | https://cachepolicyanalyzer-bz.onrender.com |

### Frontend — Vercel

The React and Vite frontend is hosted on Vercel.

| Setting | Value |
|---|---|
| Platform | Vercel |
| Framework | Vite |
| Root Directory | `client` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment Variable | `VITE_API_URL` |

The frontend communicates with the deployed backend through the configured API URL.

---

## 13. Screenshots

### Interactive Cache Simulator
<img width="1125" height="810" alt="image" src="https://github.com/user-attachments/assets/79e69b0a-c7ac-451c-87a8-24e56d85aa76" />

### Step-by-Step Cache Visualization
<img width="562" height="672" alt="image" src="https://github.com/user-attachments/assets/27a8bc85-3ff9-467d-804c-e04ba65be8f0" />

### Benchmark Configuration
<img width="943" height="690" alt="image" src="https://github.com/user-attachments/assets/bdcf88b8-b2c6-4f7b-a9e4-1c4d4f2fd6a7" />

### Benchmark Results
<img width="797" height="703" alt="image" src="https://github.com/user-attachments/assets/01e49d84-31b4-49e9-a54f-98c60aaa071b" />



### Simulator Page

Add the simulator screenshot at:

```text
docs/screenshots/simulator.png
```

Once the image is added, display it using:

```markdown
![CachePolicyAnalyzer Simulator](docs/screenshots/simulator.png)
```

### Benchmark Page

Add the benchmark screenshot at:

```text
docs/screenshots/benchmark.png
```

Once the image is added, display it using:

```markdown
![CachePolicyAnalyzer Benchmark](docs/screenshots/benchmark.png)
```

---

## 14. Limitations and Future Improvements

### Current Limitations

- Cache contents are stored in memory.
- There is no persistent storage.
- There is no TTL-based expiration mechanism.
- The benchmark workloads are synthetic and may not represent every real-world traffic pattern.
- Execution timings depend on the machine and runtime environment.
- The deployed backend may sleep after inactivity because it uses a free hosting tier.

### Future Improvements

- Implement additional eviction policies such as ARC and TinyLFU.
- Introduce frequency aging and decay mechanisms.
- Support more configurable workload patterns.
- Add larger benchmark configurations.
- Explore real-world request traces.
- Add persistent storage and cache monitoring.
- Improve benchmark visualization and reporting.

---

## 15. Team Contributions

CachePolicyAnalyzer was developed collaboratively by a team of three members.

| Team Member | Contributions |
|---|---|
| **Md Rameez Ali** | Project skeleton, FIFO and LRU implementations, simulator, Express API and backend deployment |
| **Mohammed Abdul Fahad** | LFU implementation, naive implementations, tests and benchmark development |
| **P. Mohana Chaitanya Teja** | Workload generation, React frontend, interactive simulator UI, documentation and demo preparation |

All team members contributed to developing and understanding the overall project.

---

## Conclusion

CachePolicyAnalyzer demonstrates how the effectiveness of a cache eviction policy depends on the workload it handles.

Through algorithm implementations, seeded workload generation, benchmark comparisons and interactive visualization, the project provides a practical way to understand the trade-offs between FIFO, LRU and LFU.

**The key takeaway: the best cache eviction policy depends on the access pattern, not simply on the algorithm.**

---

**Developed as part of the BeingZero project.**
