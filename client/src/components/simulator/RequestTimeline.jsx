import { useEffect, useRef } from 'react';

function RequestTimeline({ trace, policy, stepIndex, onSelectStep }) {
  const itemRefs = useRef(new Map());

  useEffect(() => {
    if (stepIndex < 0) return;
    const activeEl = itemRefs.current.get(stepIndex);
    if (!activeEl || typeof activeEl.scrollIntoView !== 'function') return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    activeEl.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [stepIndex]);

  return (
    <section
      className="timeline-section"
      data-policy={policy}
      aria-labelledby="timeline-title"
    >
      <div className="timeline-header">
        <h4 id="timeline-title">Request Timeline</h4>
        <span className="timeline-hint">Click any request to inspect that step</span>
      </div>

      <ol className="timeline-track" aria-label="Simulation requests">
        {trace.map((step, idx) => {
          const isCurrent = idx === stepIndex;
          const isCompleted = idx < stepIndex;
          const isProcessed = idx <= stepIndex;

          const itemClass = [
            'timeline-item',
            isCurrent
              ? 'timeline-item--current'
              : isCompleted
                ? 'timeline-item--completed'
                : 'timeline-item--upcoming',
          ].join(' ');

          const statusClass = !isProcessed
            ? 'timeline-status--pending'
            : step.hit
              ? 'timeline-status--hit'
              : 'timeline-status--miss';

          const statusLabel = !isProcessed ? 'Pending' : step.hit ? 'HIT' : 'MISS';

          return (
            <li key={`${idx}-${step.key}`} className="timeline-list-item">
              <button
                type="button"
                ref={(el) => {
                  if (el) itemRefs.current.set(idx, el);
                  else itemRefs.current.delete(idx);
                }}
                className={itemClass}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Request ${idx + 1}: ${step.key}, ${
                  isProcessed ? (step.hit ? 'hit' : 'miss') : 'not processed yet'
                }`}
                onClick={() => onSelectStep(idx)}
              >
                <span className="timeline-pos">#{idx + 1}</span>
                <span className="timeline-key" title={step.key}>
                  {step.key}
                </span>
                <span className={`timeline-status ${statusClass}`}>{statusLabel}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default RequestTimeline;
