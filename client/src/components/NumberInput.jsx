import { useEffect, useState } from 'react';

export default function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
  suffix = '세',
  helper,
  minError,
  maxError,
  onValidityChange,
}) {
  const [draft, setDraft] = useState(() => String(value ?? ''));
  const [validationError, setValidationError] = useState('');

  function validate(raw) {
    if (raw === '') return { valid: false, error: '' };

    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return { valid: false, error: '숫자로 입력해 주세요.' };

    const lower = Number.isFinite(Number(min)) ? Number(min) : -Infinity;
    const upper = Number.isFinite(Number(max)) ? Number(max) : Infinity;

    if (parsed < lower) {
      return {
        valid: false,
        error: minError || `${lower} 이상으로 입력해 주세요.`,
      };
    }

    if (parsed > upper) {
      return {
        valid: false,
        error: maxError || `${upper} 이하로 입력해 주세요.`,
      };
    }

    return { valid: true, error: '' };
  }

  function report(raw, commit = false) {
    const result = validate(raw);
    setValidationError(result.error);
    onValidityChange?.(result.valid);

    if (result.valid && commit) {
      onChange(Number(raw));
    }

    return result;
  }

  useEffect(() => {
    const next = value == null ? '' : String(value);
    setDraft(next);
    report(next, false);
    // onChange/onValidityChange are event callbacks; value/min/max changes are the validation inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, min, max]);

  function handleChange(event) {
    const digits = event.target.value.replace(/[^0-9]/g, '');

    if (digits === '') {
      setDraft('');
      setValidationError('');
      onValidityChange?.(false);
      return;
    }

    const next = String(Number(digits));
    setDraft(next);

    const result = report(next, false);
    if (result.valid) onChange(Number(next));
  }

  function handleBlur() {
    if (draft === '') {
      const restored = value == null ? '' : String(value);
      setDraft(restored);
      report(restored, false);
      return;
    }

    // 범위를 벗어난 값은 사용자가 이유를 볼 수 있도록 그대로 남긴다.
    report(draft, true);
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
          className={`input ${validationError ? 'input-invalid' : ''}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={draft}
          aria-invalid={Boolean(validationError)}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
        />
        <span className="input-suffix">{suffix}</span>
      </div>
      {validationError ? <span className="field-error">{validationError}</span> : null}
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
