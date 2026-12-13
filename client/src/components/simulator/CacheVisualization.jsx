import { useLayoutEffect, useMemo, useRef } from 'react';

const MAX_INDIVIDUAL_SLOTS = 24;

const POLICY_INFO = {
  fifo: {
    name: 'FIFO',
    summary: 'Oldest inserted item is evicted when the cache is full.',
    orderHint: 'Cache order: newest inserted -> oldest inserted',
  },
  lru: {
    name: 'LRU',
    summary: 'Least recently accessed item is evicted when the cache is full.',
    orderHint: 'Cache order: most recently used -> least recently used',
  },
  lfu: {
    name: 'LFU',
    summary: 'Least frequently accessed item is evicted when the cache is full.',
    orderHint: 'Cache order: lowest-frequency group -> higher-frequency groups',
  },
};

function CacheVisualization({ policy, capacity, trace, stepIndex }) {
  const slotRefs = useRef(new Map());
  const prevRectsRef = useRef(new Map());
  const prevTraceRef = useRef(trace);

  const currentStep = stepIndex >= 0 && stepIndex < trace.length ? trace[stepIndex] : null;
  const cache = useMemo(() => (currentStep ? currentStep.cache : []), [currentStep]);
  const capNumber = Number(capacity);
  const info = POLICY_INFO[policy] || {
    name: String(policy).toUpperCase(),
    summary: 'Eviction follows the selected cache policy.',
    orderHint: 'Cache order returned by backend',
  };

  // FLIP animation when keys reorder inside the cache array between steps.
  useLayoutEffect(() => {
    if (prevTraceRef.current !== trace) {
      prevTraceRef.current = trace;
      prevRectsRef.current.clear();
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const nextRects = new Map();
    for (const key of cache) {
      const el = slotRefs.current.get(key);
      if (el) {
        nextRects.set(key, el.getBoundingClientRect());
      }
    }

    const cleanupFns = [];

    if (reducedMotion) {
      for (const key of cache) {
        const el = slotRefs.current.get(key);
        if (el) {
          el.style.transition = '';
          el.style.transform = '';
        }
      }
    } else {
      for (const [key, nextRect] of nextRects.entries()) {
        const prevRect = prevRectsRef.current.get(key);
        const el = slotRefs.current.get(key);
        if (!prevRect || !el) continue;

        const dx = prevRect.left - nextRect.left;
        const dy = prevRect.top - nextRect.top;
        if (dx !== 0 || dy !== 0) {
          el.style.transition = 'none';
          el.style.transform = `translate(${dx}px, ${dy}px)`;
          // Force reflow so the browser registers the starting offset before transitioning.
          el.getBoundingClientRect();
          el.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
          el.style.transform = '';

          let fallbackTimer = null;
          const onTransitionEnd = (event) => {
            if (event.target === el && event.propertyName === 'transform') {
              clearInlineTransition();
            }
          };
          const clearInlineTransition = () => {
            el.style.transition = '';
            el.removeEventListener('transitionend', onTransitionEnd);
            if (fallbackTimer !== null) {
              clearTimeout(fallbackTimer);
              fallbackTimer = null;
            }
          };

          el.addEventListener('transitionend', onTransitionEnd);
          fallbackTimer = setTimeout(clearInlineTransition, 300);
          cleanupFns.push(() => {
            el.style.transition = '';
            el.style.transform = '';
            el.removeEventListener('transitionend', onTransitionEnd);
            if (fallbackTimer !== null) {
              clearTimeout(fallbackTimer);
              fallbackTimer = null;
            }
          });
        }
      }
    }

    prevRectsRef.current = nextRects;

    return () => {
      cleanupFns.forEach((fn) => fn());
    };
  }, [cache, stepIndex, trace]);

  const emptyCount = Math.max(0, capNumber - cache.length);
  const renderIndividualEmpty = capNumber <= MAX_INDIVIDUAL_SLOTS;
  const emptyIndices = renderIndividualEmpty
    ? Array.from({ length: emptyCount }, (_, i) => cache.length + i + 1)
    : [];

  return (
    <section className="cache-viz" data-policy={policy} aria-labelledby="cache-viz-title">
      <div className="cache-viz-header">
        <div className="cache-viz-title-group">
          <div className="cache-viz-title-row">
            <h4 id="cache-viz-title">Cache Memory Visualization</h4>
            <span className="policy-badge">{info.name}</span>
          </div>
          <div className="cache-viz-meta">
            <span>
              Capacity: <strong>{capNumber.toLocaleString('en-US')}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {currentStep
                ? `Request ${stepIndex + 1} of ${trace.length}`
                : `Initial state (0 of ${trace.length} processed)`}
            </span>
          </div>
        </div>
      </div>

      <p className="policy-guide">
        <strong>{info.name}:</strong> {info.summary}
      </p>

      <div className="cache-event-bar" role="status" aria-live="polite">
        <div className="cache-event-left">
          {!currentStep && (
            <span className="event-pill event-pill-initial">Empty cache</span>
          )}
          {currentStep && currentStep.hit && (
            <span key={`event-${stepIndex}`} className="event-pill event-pill-hit">
              HIT · <span className="cache-event-key">{currentStep.key}</span>
            </span>
          )}
          {currentStep && !currentStep.hit && (
            <span key={`event-${stepIndex}`} className="event-pill event-pill-miss">
              MISS · <span className="cache-event-key">{currentStep.key}</span>
            </span>
          )}
          {currentStep && currentStep.evicted !== null && (
            <span key={`evicted-${stepIndex}`} className="evicted-pill">
              Evicted: <code>{currentStep.evicted}</code>
            </span>
          )}
        </div>
        <span className="cache-order-hint">{info.orderHint}</span>
      </div>

      <div className="cache-slots-grid" role="list" aria-label="Cache slots">
        {cache.map((slotKey, index) => {
          const isAccessed = Boolean(currentStep && currentStep.key === slotKey);
          const isHit = Boolean(isAccessed && currentStep.hit);
          const isInserted = Boolean(isAccessed && !currentStep.hit);

          const slotClass = [
            'cache-slot',
            'cache-slot--occupied',
            isHit ? 'cache-slot--hit' : '',
            isInserted ? 'cache-slot--inserted' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={`occ-${slotKey}`}
              role="listitem"
              ref={(el) => {
                if (el) slotRefs.current.set(slotKey, el);
                else slotRefs.current.delete(slotKey);
              }}
              className={slotClass}
            >
              <div className="cache-slot-top">
                <span className="cache-slot-index">Slot {index + 1}</span>
                {isHit && (
                  <span key={`tag-${stepIndex}`} className="cache-slot-tag cache-slot-tag--hit">
                    Hit
                  </span>
                )}
                {isInserted && (
                  <span
                    key={`tag-${stepIndex}`}
                    className="cache-slot-tag cache-slot-tag--inserted"
                  >
                    New
                  </span>
                )}
              </div>
              <div className="cache-slot-key">{slotKey}</div>
            </div>
          );
        })}

        {emptyIndices.map((slotNumber) => (
          <div
            key={`empty-${slotNumber}`}
            role="listitem"
            className="cache-slot cache-slot--empty"
          >
            <div className="cache-slot-top">
              <span className="cache-slot-index">Slot {slotNumber}</span>
            </div>
            <div className="cache-slot-key">Empty</div>
          </div>
        ))}

        {!renderIndividualEmpty && emptyCount > 0 && (
          <div
            role="listitem"
            className="cache-slot cache-slot--empty cache-slot--summary"
          >
            <span className="cache-slot-index">
              Slots {cache.length + 1}–{capNumber.toLocaleString('en-US')}
            </span>
            <span className="cache-slot-key">
              {emptyCount.toLocaleString('en-US')} empty {emptyCount === 1 ? 'slot' : 'slots'} remaining
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

export default CacheVisualization;
