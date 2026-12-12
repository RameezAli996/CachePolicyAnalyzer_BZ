const express = require('express');
const cors = require('cors');
const { POLICIES, createPolicy } = require('./policies');
const { simulate } = require('./simulator');
const { WORKLOADS, generateWorkload } = require('./workloads');
const { runBenchmark } = require('./benchmarkRunner');

const MAX_KEYS = 100000;
const MAX_CAPACITY = 100000;
const MAX_REQUESTS = 100000;

function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  // Health check (also handy for deployment platforms).
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // Which policies the API supports.
  app.get('/policies', (req, res) => res.json({ policies: Object.keys(POLICIES) }));

  // Run ONE policy over a key sequence and return the step-by-step trace.
  // Body: { policy: "lru", capacity: 2, keys: ["A","B","A","C"] }
  app.post('/simulate', (req, res) => {
    const { policy, capacity, keys } = req.body || {};

    if (typeof policy !== 'string' || !POLICIES[policy.toLowerCase()]) {
      return res.status(400).json({
        error: `policy must be one of: ${Object.keys(POLICIES).join(', ')}`,
      });
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
      return res.status(400).json({ error: `capacity must be an integer between 1 and ${MAX_CAPACITY}` });
    }
    if (!Array.isArray(keys) || keys.length > MAX_KEYS) {
      return res.status(400).json({ error: `keys must be an array with at most ${MAX_KEYS} items` });
    }
    if (!keys.every((k) => typeof k === 'string' || typeof k === 'number')) {
      return res.status(400).json({ error: 'every key must be a string or a number' });
    }

    try {
      // Normalise to strings so 1 and "1" are the same key.
      const cache = createPolicy(policy, capacity);
      const result = simulate(cache, keys.map(String));
      return res.json({ policy: policy.toLowerCase(), capacity, ...result });
    } catch (err) {
      if (/not implemented/i.test(err.message)) {
        return res.status(501).json({ error: `${policy} is not implemented yet` });
      }
      return res.status(500).json({ error: 'simulation failed' });
    }
  });

  // List the workload generators the benchmark can use.
  app.get('/workloads', (req, res) => {
    res.json({
      workloads: WORKLOADS.map(({ id, name, description }) => ({ id, name, description })),
    });
  });

  // Generate ONE workload and run all three policies on it.
  // Body: { workload: "zipfian", capacity: 100, numRequests: 10000, seed: 42 }
  app.post('/benchmark', (req, res) => {
    const { workload, capacity, numRequests } = req.body || {};
    const seed = req.body && req.body.seed !== undefined ? req.body.seed : 42;

    if (typeof workload !== 'string' || !WORKLOADS.some((w) => w.id === workload)) {
      return res.status(400).json({
        error: `workload must be one of: ${WORKLOADS.map((w) => w.id).join(', ')}`,
      });
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
      return res.status(400).json({ error: `capacity must be an integer between 1 and ${MAX_CAPACITY}` });
    }
    if (!Number.isInteger(numRequests) || numRequests < 1 || numRequests > MAX_REQUESTS) {
      return res.status(400).json({ error: `numRequests must be an integer between 1 and ${MAX_REQUESTS}` });
    }
    if (!Number.isInteger(seed)) {
      return res.status(400).json({ error: 'seed must be an integer' });
    }

    try {
      const keys = generateWorkload(workload, { numRequests, seed });
      const { results, best, bestPolicies } = runBenchmark(keys, capacity);
      return res.json({ workload, capacity, numRequests, seed, results, best, bestPolicies });
    } catch (err) {
      if (/not implemented/i.test(err.message)) {
        return res.status(501).json({ error: 'a policy is not implemented yet' });
      }
      return res.status(500).json({ error: 'benchmark failed' });
    }
  });

  // Unknown routes.
  app.use((req, res) => res.status(404).json({ error: 'not found' }));

  // Error handler (must be last). Turns body-parser errors such as broken
  // JSON into a clean JSON response, instead of an HTML page with file paths.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'request body is not valid JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'request body is too large' });
    }
    return res.status(500).json({ error: 'internal server error' });
  });

  return app;
}

module.exports = { createApp };
