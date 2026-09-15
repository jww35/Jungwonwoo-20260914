export default function WhatIfSlider({ label, value, min, max, step, onChange, format, helper }) {
  const span = Math.max(1, max - min);
  const percentage = Math.max(0, Math.min(100, ((value - min) / span) * 100));

  return (
    <label className="whatif-control">
      <div className="whatif-label-row">
        <span>{label}</span>
        <strong>{format(value)}</strong>
      </div>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, value))}
        style={{ '--range-progress': `${percentage}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="whatif-range-limits" aria-hidden="true">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
