const SPEED_OPTIONS = [
  { value: 0.5, label: '0.5x' },
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
];

function PlaybackControls({
  stepIndex,
  totalSteps,
  isPlaying,
  speed,
  onPrev,
  onPlay,
  onPause,
  onNext,
  onReset,
  onSpeedChange,
}) {
  const atStart = stepIndex <= -1;
  const atEnd = totalSteps === 0 || stepIndex >= totalSteps - 1;

  return (
    <div className="playback-bar" role="region" aria-label="Playback controls">
      <div className="playback-buttons">
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={onPrev}
          disabled={atStart}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn btn-small"
          onClick={onPlay}
          disabled={isPlaying || atEnd}
        >
          Play
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={onPause}
          disabled={!isPlaying}
        >
          Pause
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={onNext}
          disabled={atEnd}
        >
          Next
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={onReset}
          disabled={atStart && !isPlaying}
        >
          Reset
        </button>
      </div>

      <div className="playback-meta">
        <span
          className={`playback-state ${isPlaying ? 'playback-state--playing' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className="playback-state-dot" aria-hidden="true" />
          {isPlaying ? 'Playing' : atEnd && totalSteps > 0 ? 'Finished' : 'Paused'}
        </span>

        <div className="speed-group" role="group" aria-label="Playback speed">
          <span className="speed-label">Speed</span>
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`speed-btn ${speed === opt.value ? 'speed-btn--active' : ''}`}
              aria-pressed={speed === opt.value}
              onClick={() => onSpeedChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PlaybackControls;
