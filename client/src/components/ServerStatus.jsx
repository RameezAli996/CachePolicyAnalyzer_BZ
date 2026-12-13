import { useEffect, useState } from 'react';
import { getHealth } from '../api';

// Show the longer "waking up" message only if the check takes longer than this.
const SLOW_AFTER_MS = 2000;

function ServerStatus() {
  const [status, setStatus] = useState('checking'); // 'checking' | 'online' | 'offline'
  const [slow, setSlow] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [attempt, setAttempt] = useState(0); // bump to check again

  useEffect(() => {
    let cancelled = false;

    const slowTimer = setTimeout(() => {
      if (!cancelled) setSlow(true);
    }, SLOW_AFTER_MS);

    getHealth()
      .then((data) => {
        if (cancelled) return;
        if (data && data.status === 'ok') {
          setStatus('online');
        } else {
          throw new Error('The server answered, but not with an "ok" status.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(err.message);
        setStatus('offline');
      })
      .finally(() => clearTimeout(slowTimer));

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, [attempt]);

  function handleRetry() {
    setStatus('checking');
    setSlow(false);
    setErrorMessage('');
    setAttempt((n) => n + 1);
  }

  let label;
  if (status === 'online') label = 'Server online';
  else if (status === 'offline') label = 'Server unavailable';
  else label = slow ? 'Waking server…' : 'Checking server…';

  return (
    <div className="server-status">
      <p className={`status-pill status-${status}`} role="status">
        {status === 'checking' && <span className="spinner" aria-hidden="true" />}
        {label}
      </p>

      {status === 'checking' && slow && (
        <p className="status-note">
          Waking up the server, this can take up to a minute…
        </p>
      )}

      {status === 'offline' && (
        <div className="status-note status-note-error" role="alert">
          <span>{errorMessage}</span>
          <button type="button" className="btn btn-small" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}

export default ServerStatus;