import { useEffect, useRef, useState } from 'react';
import { getPolicies, simulate } from '../api';
import CacheVisualization from '../components/simulator/CacheVisualization';
import PlaybackControls from '../components/simulator/PlaybackControls';
import RequestTimeline from '../components/simulator/RequestTimeline';
import StepExplanation from '../components/simulator/StepExplanation';

const MAX_KEYS = 50;
const MAX_CAPACITY = 100000;

const SPEED_INTERVAL_MS = {
  0.5: 1600,
  1: 900,
  2: 450,
};

const EXAMPLES = [
  { label: 'Load Example 1', capacity: '2', keys: 'A,B,A,C' },
  { label: 'Load Example 2', capacity: '2', keys: 'A,A,A,B,C,D' },
];

// "A, B,,C ," -> ["A", "B", "C"]
function parseKeys(text) {
  return text
    .split(',')
    .map((k) => k.trim())
    .filter((k) => k !== '');
}

// Returns an error message, or '' when the capacity text is fine.
function validateCapacity(text) {
  const t = text.trim();
  if (t === '') return 'Enter a capacity.';
  if (!/^\d+$/.test(t)) return 'Capacity must be a whole number.';
  const n = Number(t);
  if (n < 1 || n > MAX_CAPACITY) {
    return `Capacity must be between 1 and ${MAX_CAPACITY}.`;
  }
  return '';
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function formatPercent(rate) {
  return typeof rate === 'number' && Number.isFinite(rate)
    ? `${(rate * 100).toFixed(1)}%`
    : '—';
}

function formatCount(n) {
  return Number.isInteger(n) ? String(n) : '—';
}

// Is this response safe to show? It must have one well-formed trace entry per key we sent.
function isValidResult(data, expectedKeys, expectedCapacity) {
  if (!data || typeof data !== 'object') return false;
  if (!Array.isArray(data.trace) || data.trace.length !== expectedKeys.length) return false;
  return data.trace.every(
    (step, idx) =>
      step &&
      typeof step.key === 'string' &&
      step.key === expectedKeys[idx] &&
      typeof step.hit === 'boolean' &&
      (step.evicted === null || typeof step.evicted === 'string') &&
      Array.isArray(step.cache) &&
      step.cache.length <= expectedCapacity &&
      step.cache.every((k) => typeof k === 'string')
  );
}

function SimulatorPage({ isActive = true }) {
  // --- the policy list loaded from the server ---
  const [policies, setPolicies] = useState([]);
  const [policyStatus, setPolicyStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [policyError, setPolicyError] = useState('');
  const [attempt, setAttempt] = useState(0); // bump to retry

  // --- what the user typed ---
  const [policy, setPolicy] = useState('lru');
  const [capacity, setCapacity] = useState('2');
  const [keysText, setKeysText] = useState('');

  // --- running a simulation ---
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState('');
  // The last successful run: the settings used, and what the server answered.
  const [run, setRun] = useState(null); // { config, result } or null

  // --- interactive visualization + playback ---
  const [stepIndex, setStepIndex] = useState(-1); // -1 = initial empty cache
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [prevIsActive, setPrevIsActive] = useState(isActive);
  const requestSeqRef = useRef(0);

  // Stop playback immediately when switching away from the Simulator tab.
  if (prevIsActive !== isActive) {
    setPrevIsActive(isActive);
    if (!isActive) {
      setIsPlaying(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    getPolicies()
      .then((data) => {
        if (cancelled) return;
        if (!Array.isArray(data.policies) || data.policies.length === 0) {
          throw new Error('The server returned no policies.');
        }
        setPolicies(data.policies);
        setPolicy((current) =>
          data.policies.includes(current) ? current : data.policies[0]
        );
        setPolicyStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setPolicyError(err.message);
        setPolicyStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    if (!isPlaying || !isActive || !run) return;
    const totalSteps = run.result.trace.length;
    if (totalSteps === 0 || stepIndex >= totalSteps - 1) return;

    const delay = SPEED_INTERVAL_MS[speed] ?? SPEED_INTERVAL_MS[1];
    const timer = setTimeout(() => {
      const nextStep = Math.min(stepIndex + 1, totalSteps - 1);
      setStepIndex(nextStep);
      if (nextStep >= totalSteps - 1) {
        setIsPlaying(false);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [isPlaying, isActive, run, speed, stepIndex]);

  function clearSimulationState() {
    requestSeqRef.current += 1;
    setIsRunning(false);
    setIsPlaying(false);
    setRun(null);
    setStepIndex(-1);
    setRunError('');
  }

  function retryPolicies() {
    setPolicyStatus('loading');
    setAttempt((n) => n + 1);
  }

  function handlePolicyChange(nextPolicy) {
    setPolicy(nextPolicy);
    clearSimulationState();
  }

  function handleCapacityChange(nextCapacity) {
    setCapacity(nextCapacity);
    clearSimulationState();
  }

  function handleKeysChange(nextKeysText) {
    setKeysText(nextKeysText);
    clearSimulationState();
  }

  function loadExample(example) {
    setCapacity(example.capacity);
    setKeysText(example.keys);
    clearSimulationState();
  }

  async function handleRun(event) {
    event.preventDefault();
    if (isRunning || !isValid) return;

    const config = { policy, capacity: capacity.trim(), keys };
    const reqSeq = ++requestSeqRef.current;

    setIsPlaying(false);
    setStepIndex(-1);
    setIsRunning(true);
    setRunError('');
    try {
      const data = await simulate(config);
      if (reqSeq !== requestSeqRef.current) return;
      if (!isValidResult(data, config.keys, Number(config.capacity))) {
        throw new Error('The server sent an unexpected response. Please try again.');
      }
      setRun({ config, result: data });
      setStepIndex(-1);
    } catch (err) {
      if (reqSeq !== requestSeqRef.current) return;
      setRunError(err.message);
    } finally {
      if (reqSeq === requestSeqRef.current) {
        setIsRunning(false);
      }
    }
  }

  function handlePrev() {
    setIsPlaying(false);
    setStepIndex((prev) => Math.max(-1, prev - 1));
  }

  function handleNext() {
    if (!run) return;
    setIsPlaying(false);
    setStepIndex((prev) => Math.min(run.result.trace.length - 1, prev + 1));
  }

  function handlePlay() {
    if (!run || stepIndex >= run.result.trace.length - 1) return;
    setIsPlaying(true);
  }

  function handlePause() {
    setIsPlaying(false);
  }

  function handleReset() {
    setIsPlaying(false);
    setStepIndex(-1);
  }

  function handleSelectStep(idx) {
    if (!run) return;
    setIsPlaying(false);
    setStepIndex(Math.max(-1, Math.min(idx, run.result.trace.length - 1)));
  }

  // --- values worked out from the state above (not stored separately) ---
  const keys = parseKeys(keysText);
  const capacityError = validateCapacity(capacity);
  const keysError =
    keys.length > MAX_KEYS
      ? `Too many keys (${keys.length}). The step-through supports up to ${MAX_KEYS}.`
      : '';
  const isValid =
    policyStatus === 'ready' && !capacityError && keys.length >= 1 && !keysError;

  // --- step-derived statistics for the active simulation ---
  const trace = run ? run.result.trace : [];
  const clampedStep = run
    ? Math.max(-1, Math.min(stepIndex, trace.length - 1))
    : -1;
  const processedCount = run ? clampedStep + 1 : 0;

  let hitsSoFar = 0;
  for (let i = 0; i <= clampedStep; i++) {
    if (trace[i].hit) hitsSoFar += 1;
  }
  const missesSoFar = processedCount - hitsSoFar;
  const currentHitRate = processedCount > 0 ? hitsSoFar / processedCount : null;
  const currentOccupancy =
    clampedStep >= 0 && trace[clampedStep] ? trace[clampedStep].cache.length : 0;
  const runCapacity = run ? Number(run.config.capacity) : 0;

  return (
    <section aria-labelledby="sim-title">
      <h2 id="sim-title">Simulator</h2>
      <p className="muted">
        Choose a policy and a cache size, then type the keys that are requested,
        in order. Keys are case-sensitive.
      </p>

      <form className="sim-form" noValidate onSubmit={handleRun}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="sim-policy">Policy</label>
            <select
              id="sim-policy"
              value={policyStatus === 'ready' ? policy : ''}
              onChange={(e) => handlePolicyChange(e.target.value)}
              disabled={policyStatus !== 'ready'}
              aria-describedby="sim-policy-status"
            >
              {policyStatus === 'ready' ? (
                policies.map((p) => (
                  <option key={p} value={p}>
                    {p.toUpperCase()}
                  </option>
                ))
              ) : (
                <option value="">
                  {policyStatus === 'loading' ? 'Loading policies…' : 'Unavailable'}
                </option>
              )}
            </select>
            {policyStatus === 'loading' && (
              <p id="sim-policy-status" className="field-hint">
                Loading policies… the server may take up to a minute to wake up.
              </p>
            )}
            {policyStatus === 'error' && (
              <div id="sim-policy-status" className="field-error" role="alert">
                <span>{policyError}</span>
                <button type="button" className="btn btn-small" onClick={retryPolicies}>
                  Retry
                </button>
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="sim-capacity">Capacity (cache slots)</label>
            <input
              id="sim-capacity"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={capacity}
              onChange={(e) => handleCapacityChange(e.target.value)}
              aria-invalid={capacityError ? 'true' : 'false'}
              aria-describedby={capacityError ? 'sim-capacity-error' : undefined}
            />
            {capacityError && (
              <p id="sim-capacity-error" className="field-error">
                {capacityError}
              </p>
            )}
          </div>

          <div className="field field-wide">
            <label htmlFor="sim-keys">Key sequence (comma separated)</label>
            <input
              id="sim-keys"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="A,B,A,C"
              value={keysText}
              onChange={(e) => handleKeysChange(e.target.value)}
              aria-invalid={keysError ? 'true' : 'false'}
              aria-describedby={keysError ? 'sim-keys-hint sim-keys-error' : 'sim-keys-hint'}
            />
            <p id="sim-keys-hint" className="field-hint">
              Up to {MAX_KEYS} keys. Spaces around commas are ignored.
            </p>
            {keysError && (
              <p id="sim-keys-error" className="field-error">
                {keysError}
              </p>
            )}
          </div>
        </div>

        <div className="button-row">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              className="btn btn-secondary"
              onClick={() => loadExample(ex)}
            >
              {ex.label}
            </button>
          ))}
        </div>
        <p className="field-hint">
          Example 1 (A,B,A,C) makes FIFO and LRU evict different keys. Example 2
          (A,A,A,B,C,D) does the same for LRU and LFU.
        </p>
        <div className="run-row">
          <button type="submit" className="btn" disabled={!isValid || isRunning}>
            {isRunning ? 'Running…' : 'Run Simulation'}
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
          <strong>Simulation failed.</strong> {runError}
        </div>
      )}

      {run && (
        <div className="results" aria-labelledby="sim-results-title">
          <h3 id="sim-results-title">Simulation Trace &amp; Results</h3>
          <p className="muted run-config">
            <span className="run-policy-tag" data-policy={run.config.policy}>
              {run.config.policy.toUpperCase()}
            </span>{' '}
            · capacity {Number(run.config.capacity).toLocaleString('en-US')} ·{' '}
            {plural(run.config.keys.length, 'request')}
          </p>
          <p className="muted run-config">Keys: {run.config.keys.join(', ')}</p>

          <PlaybackControls
            stepIndex={clampedStep}
            totalSteps={trace.length}
            isPlaying={isPlaying}
            speed={speed}
            onPrev={handlePrev}
            onPlay={handlePlay}
            onPause={handlePause}
            onNext={handleNext}
            onReset={handleReset}
            onSpeedChange={setSpeed}
          />

          <RequestTimeline
            trace={trace}
            policy={run.config.policy}
            stepIndex={clampedStep}
            onSelectStep={handleSelectStep}
          />

          <CacheVisualization
            policy={run.config.policy}
            capacity={run.config.capacity}
            trace={trace}
            stepIndex={clampedStep}
          />

          <StepExplanation
            policy={run.config.policy}
            capacity={run.config.capacity}
            trace={trace}
            stepIndex={clampedStep}
          />

          <dl className="stats" aria-label="Step statistics">
            <div className="stat">
              <dt>Requests processed (of {formatCount(trace.length)})</dt>
              <dd>{formatCount(processedCount)}</dd>
            </div>
            <div className="stat stat-hits">
              <dt>Hits so far</dt>
              <dd>{formatCount(hitsSoFar)}</dd>
            </div>
            <div className="stat stat-misses">
              <dt>Misses so far</dt>
              <dd>{formatCount(missesSoFar)}</dd>
            </div>
            <div className="stat stat-rate">
              <dt>Current hit rate</dt>
              <dd>{currentHitRate === null ? '—' : formatPercent(currentHitRate)}</dd>
            </div>
            <div className="stat">
              <dt>Cache occupancy</dt>
              <dd>
                {currentOccupancy} / {runCapacity.toLocaleString('en-US')}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <div className="preview">
        <h3>Request preview</h3>
        {keys.length === 0 ? (
          <p className="muted">No keys yet. Type some above or load an example.</p>
        ) : (
          <>
            <p className="muted" aria-live="polite">
              {plural(keys.length, 'request')} · {plural(new Set(keys).size, 'distinct key')}
            </p>
            <ol className="key-chips">
              {keys.slice(0, MAX_KEYS).map((k, i) => (
                <li key={i} className="chip">
                  <span className="chip-index">{i + 1}</span>
                  {k}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}

export default SimulatorPage;
