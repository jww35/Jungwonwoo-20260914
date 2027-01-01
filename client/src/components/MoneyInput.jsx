import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatInputNumber, parseInputNumber } from '../lib/format.js';

const HISTORY_LIMIT = 100;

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

function pushHistory(stack, snapshot) {
  stack.push(snapshot);
  if (stack.length > HISTORY_LIMIT) stack.shift();
}

export default function MoneyInput({ label, value, onChange, helper, suffix = '원', min = 0 }) {
  const [draft, setDraft] = useState(() => formatInputNumber(value));
  const inputRef = useRef(null);
  const pendingCaretRef = useRef(null);
  const selectionRef = useRef({ start: 0, end: 0 });
  const lastCommittedValueRef = useRef(value);
  const historyRef = useRef({ past: [], future: [] });

  useEffect(() => {
    // 외부에서 예시 자산 등을 적용한 경우만 편집 기록을 초기화한다.
    if (value !== lastCommittedValueRef.current) {
      lastCommittedValueRef.current = value;
      historyRef.current = { past: [], future: [] };
      pendingCaretRef.current = null;
      setDraft(formatInputNumber(value));
    }
  }, [value]);

  useLayoutEffect(() => {
    const selection = pendingCaretRef.current;
    const input = inputRef.current;
    pendingCaretRef.current = null;
    if (selection && input && document.activeElement === input) {
      input.setSelectionRange(selection.start, selection.end);
    }
  }, [draft]);

  function rememberSelection(event) {
    const input = event.currentTarget;
    if (input.value !== draft) return;
    selectionRef.current = {
      start: input.selectionStart ?? draft.length,
      end: input.selectionEnd ?? draft.length,
    };
  }

  function commitValue(nextValue) {
    if (lastCommittedValueRef.current !== nextValue) {
      lastCommittedValueRef.current = nextValue;
      onChange(nextValue);
    }
  }

  function applyDraft(next, selection) {
    selectionRef.current = selection;
    if (next === draft) {
      // 콤마만 삭제하면 포맷된 값이 동일해서 React가 다시 렌더링하지 않을 수 있다.
      // 이때도 표시값과 커서를 즉시 복원해 숫자 끝으로 튀지 않도록 한다.
      const input = inputRef.current;
      if (input && input.value !== next) input.value = next;
      if (input && document.activeElement === input) {
        input.setSelectionRange(selection.start, selection.end);
      }
      pendingCaretRef.current = null;
    } else {
      pendingCaretRef.current = selection;
      setDraft(next);
    }
    commitValue(next === '' ? 0 : Math.max(min, parseInputNumber(next)));
  }

  function snapshot() {
    return { draft, ...selectionRef.current };
  }

  function restoreHistory(redo) {
    const { past, future } = historyRef.current;
    const source = redo ? future : past;
    const destination = redo ? past : future;
    const previous = source.pop();
    if (!previous) {
      applyDraft(draft, selectionRef.current);
      return;
    }
    pushHistory(destination, snapshot());
    applyDraft(previous.draft, { start: previous.start, end: previous.end });
  }

  function handleKeyDown(event) {
    rememberSelection(event);
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'z' || key === 'y') {
      // 자동 콤마 포맷은 브라우저의 기본 실행 취소 기록을 끊을 수 있다.
      event.preventDefault();
      restoreHistory(key === 'y' || event.shiftKey);
    }
  }

  function handleChange(event) {
    const inputType = event.nativeEvent.inputType;
    if (inputType === 'historyUndo' || inputType === 'historyRedo') {
      restoreHistory(inputType === 'historyRedo');
      return;
    }

    const raw = event.currentTarget.value;
    const caret = event.currentTarget.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/[^0-9]/g, '').length;
    const digits = raw.replace(/[^0-9]/g, '');
    // 편집 중 표시값은 숫자로 변환하지 않고 문자열에만 콤마를 붙여 선행 0도 보존한다.
    // 표시값 정규화는 handleBlur에서만 수행한다.
    const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    let position = caretPositionAfterDigits(formatted, digitsBeforeCaret);

    if (formatted !== draft) {
      pushHistory(historyRef.current.past, snapshot());
      historyRef.current.future = [];
    } else if (inputType === 'deleteContentForward' && formatted[position] === ',') {
      // Delete로 구분 기호를 지웠다면 커서를 콤마 뒤로 이동한다.
      position += 1;
    }

    applyDraft(formatted, { start: position, end: position });
  }

  function handleBlur() {
    pendingCaretRef.current = null;
    const parsed = draft === '' ? 0 : Math.max(min, parseInputNumber(draft));
    commitValue(parsed);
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
          onSelect={rememberSelection}
          onBeforeInput={rememberSelection}
          onPaste={rememberSelection}
          onCut={rememberSelection}
          onKeyDown={handleKeyDown}
        />
        <span className="input-suffix">{suffix}</span>
      </div>
      {helper ? <span className="field-helper">{helper}</span> : null}
    </label>
  );
}
