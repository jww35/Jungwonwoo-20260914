import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function InfoTip({ children, label = '설명 보기' }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 320 });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !popoverRef.current) return;

    const gap = 10;
    const edge = 12;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const popoverRect = popoverRef.current.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - edge * 2);

    let left;
    let top;

    if (triggerRect.right + gap + width <= window.innerWidth - edge) {
      left = triggerRect.right + gap;
      top = triggerRect.top - 8;
    } else if (triggerRect.left - gap - width >= edge) {
      left = triggerRect.left - gap - width;
      top = triggerRect.top - 8;
    } else {
      left = Math.min(
        Math.max(edge, triggerRect.left + triggerRect.width / 2 - width / 2),
        window.innerWidth - width - edge,
      );
      top = triggerRect.bottom + gap;
      if (top + popoverRect.height > window.innerHeight - edge) {
        top = triggerRect.top - popoverRect.height - gap;
      }
    }

    const maxTop = Math.max(edge, window.innerHeight - popoverRect.height - edge);
    top = Math.min(Math.max(edge, top), maxTop);

    setPosition({ left, top, width });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const closeWhenOutside = (event) => {
      if (triggerRef.current?.contains(event.target)) return;
      if (popoverRef.current?.contains(event.target)) return;
      setOpen(false);
    };

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    const reposition = () => setOpen(false);

    document.addEventListener('pointerdown', closeWhenOutside);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);

    return () => {
      document.removeEventListener('pointerdown', closeWhenOutside);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open]);

  return (
    <span className="info-tip">
      <button
        ref={triggerRef}
        type="button"
        className="info-tip-trigger"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        ?
      </button>
      {open ? createPortal(
        <div
          ref={popoverRef}
          className="info-tip-popover"
          role="tooltip"
          style={{ left: position.left, top: position.top, width: position.width }}
        >
          {children}
        </div>,
        document.body,
      ) : null}
    </span>
  );
}
