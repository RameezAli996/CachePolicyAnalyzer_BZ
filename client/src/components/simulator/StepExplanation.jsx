function buildExplanation({ policy, capacity, step }) {
  const capNumber = Number(capacity);

  if (!step) {
    return {
      primary: `The cache starts empty with ${capNumber.toLocaleString('en-US')} available ${
        capNumber === 1 ? 'slot' : 'slots'
      }.`,
      detail: 'Press Next or Play to process Request 1, or click any request in the timeline.',
    };
  }

  if (step.hit) {
    let policyDetail;
    if (policy === 'fifo') {
      policyDetail = 'Under FIFO, a cache hit leaves the insertion order unchanged.';
    } else if (policy === 'lru') {
      policyDetail = `Under LRU, key ${step.key} becomes the most recently accessed item and moves to the front.`;
    } else if (policy === 'lfu') {
      policyDetail = `Under LFU, key ${step.key} remains cached and its position was updated by the policy.`;
    } else {
      policyDetail = 'Cache order was updated according to the selected policy.';
    }

    return {
      primary: `Key ${step.key} was already present in the cache. This request was served from the cache (HIT).`,
      detail: policyDetail,
    };
  }

  if (step.evicted === null) {
    return {
      primary: `Key ${step.key} was not present in the cache (MISS). It was inserted into an available cache slot.`,
      detail: `${step.cache.length.toLocaleString('en-US')} of ${capNumber.toLocaleString(
        'en-US'
      )} slots are now occupied.`,
    };
  }

  let evictionReason;
  if (policy === 'fifo') {
    evictionReason = `FIFO evicted ${step.evicted} because it was the oldest inserted key in the cache.`;
  } else if (policy === 'lru') {
    evictionReason = `LRU evicted ${step.evicted} because it was the least recently accessed key in the cache.`;
  } else if (policy === 'lfu') {
    evictionReason = `LFU selected ${step.evicted} as the eviction victim according to its least-frequently-used eviction policy.`;
  } else {
    evictionReason = `Key ${step.evicted} was selected for eviction by the policy.`;
  }

  return {
    primary: `Key ${step.key} was not present, and the cache was full. Key ${step.evicted} was evicted before ${step.key} was inserted.`,
    detail: evictionReason,
  };
}

function StepExplanation({ policy, capacity, trace, stepIndex }) {
  const step = stepIndex >= 0 && stepIndex < trace.length ? trace[stepIndex] : null;
  const { primary, detail } = buildExplanation({ policy, capacity, step });

  return (
    <section className="step-explanation" aria-labelledby="step-explanation-title">
      <h4 id="step-explanation-title">What happened in this step?</h4>
      <p>{primary}</p>
      <p className="step-explanation-detail">{detail}</p>
    </section>
  );
}

export default StepExplanation;
