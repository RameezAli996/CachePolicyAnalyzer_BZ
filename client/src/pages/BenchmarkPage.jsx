import { useEffect, useRef, useState } from 'react';
import { getWorkloads, runBenchmark } from '../api';

const MAX_CAPACITY = 100000;
const MAX_REQUESTS = 100000;
const KNOWN_POLICIES = ['fifo', 'lru', 'lfu'];

// Returns an error message, or '' when the text is a whole number from 1 to max.
function validateCount(text, name, max) {
  const t = text.trim();
  if (t === '') return `Enter ${name.toLowerCase()}.`;
  if (!/^\d+$/.test(t)) return `${name} must be a whole number.`;
  const n = Number(t);
  if (n < 1 || n > max) {
    return `${name} must be between 1 and ${max.toLocaleString('en-US')}.`;
  }
  return '';
}

// The seed is optional: empty is fine, otherwise it must be a whole number.
function validateSeed(text) {
  const t = text.trim();
  if (t === '') return '';
  if (!/^-?\d+$/.test(t)) return 'Seed must be a whole number, or leave it empty.';
  if (!Number.isSafeInteger(Number(t))) return 'Seed is too large.';
  return '';
}

// Builds the aria-describedby text: the hint is always linked, the error only when it exists.
const describedBy = (base, hasError) =>
  hasError ? `${base}-hint ${base}-error` : `${base}-hint`;

const policyLabel = (id) => id.toUpperCase();
const formatPercent = (rate) => `${(rate * 100).toFixed(2)}%`;
const formatCount = (n) => n.toLocaleString('en-US');

// Is this response safe to show? Returns '' if yes, otherwise a short reason.
function checkBenchmarkResponse(data, config) {
  if (!data || typeof data !== 'object') return 'the response was empty';

  const { results, bestPolicies } = data;
  const total = Number(config.numRequests);

  if (!Array.isArray(results) || results.length !== KNOWN_POLICIES.length) {
    return 'the results list is missing or the wrong size';
  }

  const seen = new Set();
  for (const r of results) {
    if (!r || !KNOWN_POLICIES.includes(r.policy) || seen.has(r.policy)) {
      return 'a policy is missing, unknown or repeated';
    }
    seen.add(r.policy);
    if (!Number.isInteger(r.hits) || !Number.isInteger(r.misses) || r.hits < 0 || r.misses < 0) {
      return `${r.policy} has invalid hit or miss counts`;
    }
    if (r.hits + r.misses !== total) {
      return `${r.policy} hits and misses do not add up to the number of requests`;
    }
    if (typeof r.hitRate !== 'number' || !Number.isFinite(r.hitRate) || r.hitRate < 0 || r.hitRate > 1) {
      return `${r.policy} has an invalid hit rate`;
    }
    if (Math.abs(r.hitRate - r.hits / total) > 0.001) {
      return `${r.policy} hit rate does not match its hits`;
    }
  }

  if (
    !Array.isArray(bestPolicies) ||
    bestPolicies.length === 0 ||
    new Set(bestPolicies).size !== bestPolicies.length ||
    bestPolicies.some((p) => !seen.has(p))
  ) {
    return 'the best-policy list is missing or invalid';
  }
  const highest = Math.max(...results.map((r) => r.hitRate));
  const rateOf = (p) => results.find((r) => r.policy === p).hitRate;
  if (bestPolicies.some((p) => rateOf(p) < highest - 1e-9)) {
    return 'the best-policy list does not match the hit rates';
  }

  if (
    data.workload !== config.workload ||
    data.capacity !== Number(config.capacity) ||
    data.numRequests !== total
  ) {
    return 'the server answered for different settings';
  }
  if (!Number.isSafeInteger(data.seed)) return 'the seed is missing';
  if (config.seed !== '' && data.seed !== Number(config.seed)) {
    return 'the server used a different seed';
  }
  return '';
}

// Turns the (already checked) response into a headline and a detail line.
function summarizeWinners(result) {
  const winners = new Set(result.bestPolicies);
  const names = result.bestPolicies.map(policyLabel);
  const others = result.results.filter((r) => !winners.has(r.policy));

  if (others.length === 0) {
    return {
      headline: 'All policies tie',
      detail: `Each has a hit rate of ${formatPercent(result.results[0].hitRate)}.`,
    };
  }

  const bestRate = result.results.find((r) => r.policy === result.bestPolicies[0]).hitRate;
  const runnerUp = others.reduce((a, b) => (b.hitRate > a.hitRate ? b : a));
  const gap = (bestRate - runnerUp.hitRate) * 100;
  const close = gap < 1 ? ' (very close)' : '';
  const lead = names.length === 1 ? 'Leads' : 'Both lead';

  return {
    headline: names.length === 1 ? `Best policy: ${names[0]}` : `Tie for best: ${names.join(' and ')}`,
    detail: `${lead} ${policyLabel(runnerUp.policy)} by ${gap.toFixed(2)} percentage points${close}.`,
  };
}

function BenchmarkPage() {
  // --- the workload list loaded from the server ---
  const [workloads, setWorkloads] = useState([]);
  const [workloadStatus, setWorkloadStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [workloadError, setWorkloadError] = useState('');
  const [attempt, setAttempt] = useState(0); // bump to retry

  // --- what the user typed ---
  const [workload, setWorkload] = useState('');
  const [capacity, setCapacity] = useState('10');
  const [numRequests, setNumRequests] = useState('10000');
  const [seed, setSeed] = useState('');

  // --- running a benchmark ---
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState('');
  // The last successful run: the settings used, and what the server answered.
  const [run, setRun] = useState(null); // { config, result } or null
  const inFlightRef = useRef(false); // instant lock against double submits

  useEffect(() => {
    let cancelled = false;
    getWorkloads()
      .then((data) => {
        if (cancelled) return;
        const list = data && data.workloads;
        const wellFormed =
          Array.isArray(list) &&
          list.length > 0 &&
          list.every((w) => w && typeof w.id === 'string' && typeof w.name === 'string');
        if (!wellFormed) {
          throw new Error('The server returned an unexpected workload list.');
        }
        setWorkloads(list);
        setWorkload((current) =>
          list.some((w) => w.id === current) ? current : list[0].id
        );
        setWorkloadStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setWorkloadError(err.message);
        setWorkloadStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retryWorkloads() {
    setWorkloadStatus('loading');
    setAttempt((n) => n + 1);
  }

  // --- values worked out from the state above (not stored separately) ---
  const selectedWorkload = workloads.find((w) => w.id === workload);
  const capacityError = validateCount(capacity, 'Capacity', MAX_CAPACITY);
  const requestsError = validateCount(numRequests, 'Number of requests', MAX_REQUESTS);
  const seedError = validateSeed(seed);
  const seedText = seed.trim();
  const isValid =
    workloadStatus === 'ready' &&
    Boolean(selectedWorkload) &&
    !capacityError &&
    !requestsError &&
    !seedError;

  // True when the form no longer matches the settings of the last run.
  const isStale =
    run !== null &&
    (run.config.workload !== workload ||
      run.config.capacity !== capacity.trim() ||
      run.config.numRequests !== numRequests.trim() ||
      run.config.seed !== seedText);

  const summary = run ? summarizeWinners(run.result) : null;

  async function handleRun(event) {
    event.preventDefault();
    if (inFlightRef.current || !isValid) return;
    inFlightRef.current = true; // set BEFORE the first await, so a second click is blocked at once

    const config = {
      workload,
      workloadName: selectedWorkload.name,
      capacity: capacity.trim(),
      numRequests: numRequests.trim(),
      seed: seedText,
    };

    setIsRunning(true);
    setRunError('');
    try {
      const data = await runBenchmark(config);
      const problem = checkBenchmarkResponse(data, config);
      if (problem) {
        throw new Error(`The server sent an unexpected response (${problem}). Please try again.`);
      }
      setRun({ config, result: data });
    } catch (err) {
      setRunError(err.message);
    } finally {
      inFlightRef.current = false;
      setIsRunning(false);
    }
  }

  return (
    <section aria-labelledby="bm-title">
      <h2 id="bm-title">Benchmark</h2>
      <p className="muted">
        Generate one long sequence of requests, then run FIFO, LRU and LFU on exactly
        the same sequence and compare their hit rates. A hit means the requested key
        was already in the cache. The sequence is generated by the server, so the same
        settings always give the same result.
      </p>

      <form noValidate onSubmit={handleRun}>
        <div className="form-grid">
          <div className="field field-wide">
            <label htmlFor="bm-workload">Workload</label>
            <select
              id="bm-workload"
              value={workloadStatus === 'ready' ? workload : ''}
              onChange={(e) => setWorkload(e.target.value)}
              disabled={workloadStatus !== 'ready'}
              aria-describedby="bm-workload-status"
            >
              {workloadStatus === 'ready' ? (
                workloads.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))
              ) : (
                <option value="">
                  {workloadStatus === 'loading' ? 'Loading workloads…' : 'Unavailable'}
                </option>
              )}
            </select>
            {workloadStatus === 'loading' && (
              <p id="bm-workload-status" className="field-hint">
                Loading workloads… the server may take up to a minute to wake up.
              </p>
            )}
            {workloadStatus === 'error' && (
              <div id="bm-workload-status" className="field-error" role="alert">
                <span>{workloadError}</span>
                <button type="button" className="btn btn-small" onClick={retryWorkloads}>
                  Retry
                </button>
              </div>
            )}
            {workloadStatus === 'ready' && selectedWorkload && (
              <p id="bm-workload-status" className="field-hint">
                {selectedWorkload.description}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="bm-capacity">Capacity (cache slots)</label>
            <input
              id="bm-capacity"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              aria-invalid={capacityError ? 'true' : 'false'}
              aria-describedby={describedBy('bm-capacity', Boolean(capacityError))}
            />
            <p id="bm-capacity-hint" className="field-hint">
              How many keys the cache can hold at once.
            </p>
            {capacityError && (
              <p id="bm-capacity-error" className="field-error">
                {capacityError}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="bm-requests">Number of requests</label>
            <input
              id="bm-requests"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={numRequests}
              onChange={(e) => setNumRequests(e.target.value)}
              aria-invalid={requestsError ? 'true' : 'false'}
              aria-describedby={describedBy('bm-requests', Boolean(requestsError))}
            />
            <p id="bm-requests-hint" className="field-hint">
              How many requests to generate.
            </p>
            {requestsError && (
              <p id="bm-requests-error" className="field-error">
                {requestsError}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="bm-seed">Seed (optional)</label>
            <input
              id="bm-seed"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="default"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              aria-invalid={seedError ? 'true' : 'false'}
              aria-describedby={describedBy('bm-seed', Boolean(seedError))}
            />
            <p id="bm-seed-hint" className="field-hint">
              The same seed always gives the same request sequence. Leave empty for the
              server's default.
            </p>
            {seedError && (
              <p id="bm-seed-error" className="field-error">
                {seedError}
              </p>
            )}
          </div>
        </div>

        {isValid && (
          <div className="preview">
            <h3>Settings to run</h3>
            <p className="muted">
              <strong>{selectedWorkload.name}</strong> · capacity{' '}
              {Number(capacity).toLocaleString('en-US')} ·{' '}
              {Number(numRequests).toLocaleString('en-US')} requests · seed{' '}
              {seedText === '' ? '42 (default)' : seedText}
            </p>
          </div>
        )}

        <div className="run-row">
          <button type="submit" className="btn" disabled={!isValid || isRunning}>
            {isRunning ? 'Running…' : 'Run Benchmark'}
          </button>
          <p className={isValid ? 'form-status ok' : 'form-status'} role="status">
            {isRunning
              ? 'Running… the server may take up to a minute to wake up.'
              : isValid
                ? 'Inputs are valid.'
                : 'Waiting for valid inputs.'}
          </p>
        </div>
      </form>

      {runError && (
        <div className="banner-error" role="alert">
          <strong>Benchmark failed.</strong> {runError}
        </div>
      )}

      {run && (
        <div className="results" aria-labelledby="bm-results-title">
          <h3 id="bm-results-title">Results</h3>
          <p className="muted run-config">
            <strong>{run.config.workloadName}</strong> · capacity{' '}
            {formatCount(Number(run.config.capacity))} ·{' '}
            {formatCount(Number(run.config.numRequests))} requests · seed {run.result.seed}
            {run.config.seed === '' ? ' (server default)' : ''}
          </p>
          {isStale && (
            <p className="stale-notice" role="status">
              Inputs changed. Run again to update.
            </p>
          )}

          <p role="status">
            <strong>{summary.headline}</strong> <span className="muted">{summary.detail}</span>
          </p>


<div className="benchmark-chart" aria-label="Hit rate comparison">
  <div className="chart-heading">
    <h4>Hit Rate Comparison</h4>
    <span className="muted">Higher is better</span>
  </div>

  {run.result.results.map((r) => {
    const isWinner = run.result.bestPolicies.includes(r.policy);
    const tied = run.result.bestPolicies.length > 1;

    return (
      <div className="chart-row" key={r.policy}>
        <div className="chart-label">
          <span className="chart-label-name">
            <strong>{policyLabel(r.policy)}</strong>
            {isWinner && (
              <span className="chart-winner-badge">
                {tied ? 'Tied' : 'Best'}
              </span>
            )}
          </span>
          <span className="chart-label-value">{formatPercent(r.hitRate)}</span>
        </div>

        <div
          className="chart-track"
          role="meter"
          aria-label={`${policyLabel(r.policy)} hit rate`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Number((r.hitRate * 100).toFixed(2))}
          aria-valuetext={formatPercent(r.hitRate)}
        >
          <div
            className={`chart-bar chart-bar--${r.policy}${isWinner ? ' is-winner' : ''}`}
            style={{ width: `${r.hitRate * 100}%` }}
          />
                    </div>
                </div>
                );
            })}
            </div>


          <table className="policy-table">
            <caption className="muted">
              Hits, misses and hit rate for each policy on the same request sequence
            </caption>
            <thead>
              <tr>
                <th scope="col">Policy</th>
                <th scope="col">Hits</th>
                <th scope="col">Misses</th>
                <th scope="col">Hit rate</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {run.result.results.map((r) => {
                const isWinner = run.result.bestPolicies.includes(r.policy);
                const tied = run.result.bestPolicies.length > 1;
                return (
                  <tr key={r.policy} data-policy={r.policy}>
                    <th scope="row">
                      <span className="policy-cell">
                        {isWinner ? <mark>{policyLabel(r.policy)}</mark> : policyLabel(r.policy)}
                      </span>
                    </th>
                    <td>{formatCount(r.hits)}</td>
                    <td>{formatCount(r.misses)}</td>
                    <td>{formatPercent(r.hitRate)}</td>
                    <td>{isWinner ? (tied ? 'Tied for best' : 'Best') : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default BenchmarkPage;