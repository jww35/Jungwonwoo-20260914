import { formatInputNumber, parseInputNumber } from '../lib/format.js';

export default function MoneyInput({ label, value, onChange, helper, suffix = '원', min = 0 }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className="money-input-wrap">
        <input
          className="input money-input"
          inputMode="numeric"
          value={formatInputNumber(value)}
          onChange={(event) => onChange(Math.max(min, parseInputNumber(event.target.value)))}
        />
        <span className="input-suffix">{suffix}</span>
      </div>
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
