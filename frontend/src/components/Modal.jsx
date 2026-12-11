/*
 * components/Modal.jsx - Accessible dialog.
 * - role="dialog" + aria-modal + aria-labelledby (screen readers)
 * - focus moves into the dialog and is trapped there (Tab cycles inside)
 * - Escape or the close button closes it; focus returns to what opened it
 */
import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({ open, title, description, onClose, children, size, role = 'dialog' }) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;
    (dialog.querySelector('[data-autofocus]') || dialog.querySelector(FOCUSABLE))?.focus();
    document.body.style.overflow = 'hidden';

    // Listen on the whole document: even if a click lands on plain text inside
    // the dialog, Tab still cycles through the dialog's controls only.
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const items = [...dialog.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement) && document.activeElement !== dialog;
      if (!inside) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className={size === 'small' ? 'modal small' : 'modal'} role={role} aria-modal="true" tabIndex={-1}
        aria-labelledby={titleId} aria-describedby={description ? descId : undefined}>
        <div className="modal-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p id={descId}>{description}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close dialog">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
