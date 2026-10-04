import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatInputNumber, parseInputNumber } from '../lib/format.js';

function caretPositionAfterDigits(formatted, digitCount) {
  if (digitCount <= 0) return 0;

  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) {
      seen += 1;
      if (seen === digitCount) return index + 1;
    }
  }

  return formatted.length;
}

export default function MoneyInput({ label, value, onChange, helper, suffix = '원', min = 0 }) {
  const [draft, setDraft] = useState(() => formatInputNumber(value));
  const inputRef = useRef(null);
  const pendingCaretRef = useRef(null);

  useEffect(() => {
    setDraft(formatInputNumber(value));
  }, [value]);

  useLayoutEffect(() => {
    const nextCaret = pendingCaretRef.current;
    const input = inputRef.current;

    if (nextCaret == null || !input || document.activeElement !== input) {
      pendingCaretRef.current = null;
      return;
    }

    input.setSelectionRange(nextCaret, nextCaret);
    pendingCaretRef.current = null;
  }, [draft]);

  function handleChange(event) {
    const raw = event.currentTarget.value;
    const caret = event.currentTarget.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/[^0-9]/g, '').length;
    const digits = raw.replace(/[^0-9]/g, '');

    if (digits === '') {
      pendingCaretRef.current = 0;
      setDraft('');
      return;
    }

    const parsed = Math.max(min, parseInputNumber(digits));
    const formatted = formatInputNumber(parsed);

    // 콤마가 다시 붙어도 사용자가 편집하던 숫자 위치에 커서를 유지한다.
    pendingCaretRef.current = caretPositionAfterDigits(formatted, digitsBeforeCaret);
    setDraft(formatted);
    onChange(parsed);
  }

  function handleBlur() {
    pendingCaretRef.current = null;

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
          ref={inputRef}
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
