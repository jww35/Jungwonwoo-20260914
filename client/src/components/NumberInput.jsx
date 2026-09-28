import { useEffect, useState } from 'react';

export default function NumberInput({ label, value, onChange, min, max, suffix = '세', helper }) {
  const [draft, setDraft] = useState(() => String(value ?? ''));

  useEffect(() => {
    setDraft(value == null ? '' : String(value));
  }, [value]);

  function handleChange(event) {
    const next = event.target.value;

    if (next === '') {
      setDraft('');
      return;
    }

    const parsed = Number(next);
    if (!Number.isFinite(parsed)) return;

    setDraft(next);
    onChange(parsed);
  }

  function handleBlur() {
    if (draft === '') {
      onChange(0);
      setDraft('0');
      return;
    }

    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      onChange(0);
      setDraft('0');
      return;
    }

    onChange(parsed);
    setDraft(String(parsed));
  }

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className="money-input-wrap">
        <input
          className="input"
          type="number"
          inputMode="numeric"
          value={draft}
          min={min}
          max={max}
          onChange={handleChange}
          onBlur={handleBlur}
        />
        <span className="input-suffix">{suffix}</span>
      </div>
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
