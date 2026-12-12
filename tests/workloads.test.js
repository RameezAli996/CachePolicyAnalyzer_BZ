
const test = require('node:test');
const assert = require('node:assert');
const { WORKLOADS, generateWorkload } = require('../src/workloads');

// Check workload metadata.
test('WORKLOADS: contains recency and zipfian workloads', () => {
  assert.deepStrictEqual(
    WORKLOADS.map((w) => w.id),
    ['recency', 'zipfian']
  );

  for (const workload of WORKLOADS) {
    assert.ok(workload.name);
    assert.ok(workload.description);
  }
});

// Check recency workload generation.
test('Recency: generates the requested number of string keys', () => {
  const keys = generateWorkload('recency', {
    numRequests: 100,
    seed: 42,
  });

  assert.strictEqual(keys.length, 100);
  assert.ok(keys.every((key) => typeof key === 'string'));
});

// Check Zipfian workload generation.
test('Zipfian: generates the requested number of string keys', () => {
  const keys = generateWorkload('zipfian', {
    numRequests: 100,
    seed: 42,
  });

  assert.strictEqual(keys.length, 100);
  assert.ok(keys.every((key) => typeof key === 'string'));
});

// Check deterministic output.
test('Workloads: same seed produces identical output', () => {
  for (const id of ['recency', 'zipfian']) {
    const first = generateWorkload(id, {
      numRequests: 100,
      seed: 42,
    });

    const second = generateWorkload(id, {
      numRequests: 100,
      seed: 42,
    });

    assert.deepStrictEqual(first, second);
  }
});

// Check that different seeds can produce different output.
test('Workloads: different seeds produce different output', () => {
  for (const id of ['recency', 'zipfian']) {
    const first = generateWorkload(id, {
      numRequests: 100,
      seed: 42,
    });

    const second = generateWorkload(id, {
      numRequests: 100,
      seed: 43,
    });

    assert.notDeepStrictEqual(first, second);
  }
});

// Check empty workload generation.
test('Workloads: supports zero requests', () => {
  for (const id of ['recency', 'zipfian']) {
    assert.deepStrictEqual(
      generateWorkload(id, { numRequests: 0 }),
      []
    );
  }
});

// Check invalid workload ID.
test('Workloads: rejects unknown workload IDs', () => {
  assert.throws(
    () => generateWorkload('unknown', { numRequests: 10 }),
    /Unknown workload id/
  );
});

// Check invalid request count.
test('Workloads: rejects invalid request counts', () => {
  for (const id of ['recency', 'zipfian']) {
    assert.throws(
      () => generateWorkload(id, { numRequests: -1 }),
      /non-negative integer/
    );
  }
});

// Check invalid recency options.
test('Recency: rejects invalid p and k values', () => {
  assert.throws(
    () => generateWorkload('recency', {
      numRequests: 10,
      p: 1.5,
    }),
    /between 0 and 1/
  );

  assert.throws(
    () => generateWorkload('recency', {
      numRequests: 10,
      k: 0,
    }),
    /positive integer/
  );
});

// Check invalid Zipfian options.
test('Zipfian: rejects invalid universe and s values', () => {
  assert.throws(
    () => generateWorkload('zipfian', {
      numRequests: 10,
      universe: 0,
    }),
    /positive integer/
  );

  assert.throws(
    () => generateWorkload('zipfian', {
      numRequests: 10,
      s: 0,
    }),
    /positive number/
  );
});
