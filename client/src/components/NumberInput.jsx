import { useEffect, useState } from 'react';

export default function NumberInput({ label, value, onChange, min, max, suffix = '세', helper }) {
  const [draft, setDraft] = useState(() => String(value ?? ''));

  useEffect(() => {
    setDraft(value == null ? '' : String(value));
  }, [value]);

  function handleChange(event) {
    const digits = event.target.value.replace(/[^0-9]/g, '');

    if (digits === '') {
      setDraft('');
      return;
    }

    // 입력 중에는 자유롭게 두고, 포커스를 벗어날 때 범위를 보정한다.
    setDraft(String(Number(digits)));
  }

  function handleBlur() {
    if (draft === '') {
      // 나이처럼 0이 유효하지 않은 값은 기존 정상값을 유지한다.
      setDraft(value == null ? '' : String(value));
      return;
    }

    const parsed = Number(draft);
    const lower = Number.isFinite(Number(min)) ? Number(min) : -Infinity;
    const upper = Number.isFinite(Number(max)) ? Number(max) : Infinity;
    const normalized = Math.min(upper, Math.max(lower, parsed));

    onChange(normalized);
    setDraft(String(normalized));
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    }
  }

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className="money-input-wrap">
        <input
          className="input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={draft}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
        />
        <span className="input-suffix">{suffix}</span>
      </div>
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
