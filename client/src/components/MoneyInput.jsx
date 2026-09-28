import { useEffect, useState } from 'react';
import { formatInputNumber, parseInputNumber } from '../lib/format.js';

export default function MoneyInput({ label, value, onChange, helper, suffix = '원', min = 0 }) {
  const [draft, setDraft] = useState(() => formatInputNumber(value));

  useEffect(() => {
    setDraft(formatInputNumber(value));
  }, [value]);

  function handleChange(event) {
    const digits = event.target.value.replace(/[^0-9]/g, '');

    if (digits === '') {
      setDraft('');
      return;
    }

    const parsed = Math.max(min, parseInputNumber(digits));
    setDraft(formatInputNumber(parsed));
    onChange(parsed);
  }

  function handleBlur() {
    if (draft === '') {
      onChange(0);
      setDraft(formatInputNumber(0));
      return;
    }

    const parsed = Math.max(min, parseInputNumber(draft));
    onChange(parsed);
    setDraft(formatInputNumber(parsed));
  }

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className="money-input-wrap">
        <input
          className="input money-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9,]*"
          value={draft}
          onChange={handleChange}
          onBlur={handleBlur}
        />
        <span className="input-suffix">{suffix}</span>
      </div>
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
