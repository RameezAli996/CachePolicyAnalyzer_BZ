const DEFAULT_API_URL = 'https://cachepolicyanalyzer-bz.onrender.com';

// Remove trailing slashes so `${API_URL}/health` never becomes "//health".
export const API_URL = (import.meta.env?.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

// Render's free tier can take up to a minute to wake up, so we wait up to 90 seconds.
const TIMEOUT_MS = 90000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, signal: controller.signal });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('The server took too long to respond. Please try again.', { cause: err });
    }
    throw new Error(
      'Could not reach the server. Check your internet connection and try again.',
      { cause: err }
    );
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Body was not JSON (for example an HTML error page while the server wakes up).
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (status ${res.status}).`);
  }
  if (data === null) {
    throw new Error('The server sent an unexpected response.');
  }
  return data;
}

function post(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function getHealth() {
  return request('/health');
}

export function getPolicies() {
  return request('/policies');
}

export function getWorkloads() {
  return request('/workloads');
}

export function simulate({ policy, capacity, keys }) {
  return post('/simulate', { policy, capacity: Number(capacity), keys });
}

export function runBenchmark({ workload, capacity, numRequests, seed }) {
  const body = {
    workload,
    capacity: Number(capacity),
    numRequests: Number(numRequests),
  };
  // Leave seed out when the box is empty, so the server uses its default of 42.
  if (seed !== '' && seed !== null && seed !== undefined) {
    body.seed = Number(seed);
  }
  return post('/benchmark', body);
}