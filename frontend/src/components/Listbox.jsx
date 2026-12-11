/*
 * components/Listbox.jsx - Accessible custom dropdown (used instead of a
 * native <select>, following the ux-ui-agent-skills Listbox pattern).
 *
 * Keyboard: Enter/Space/ArrowDown opens; ArrowUp/ArrowDown/Home/End move;
 * Enter/Space picks; Escape closes and returns focus; typing a letter jumps
 * to the first matching option (typeahead).
 * ARIA: button trigger with aria-haspopup + aria-expanded, popup role="listbox"
 * with aria-activedescendant, options role="option" with aria-selected.
 */
import { Check, ChevronDown, CircleAlert } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export default function Listbox({
  label, value, onChange, options, placeholder = 'Select an option',
  error, hint, disabled = false, required = false, hideLabel = false,
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const typed = useRef({ text: '', timer: null });

  const selectedIndex = options.findIndex((o) => String(o.value) === String(value));
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  function openList(index = selectedIndex >= 0 ? selectedIndex : 0) {
    if (disabled || options.length === 0) return;
    setActive(Math.max(0, index));
    setOpen(true);
  }

  function close(focusTrigger = true) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  function choose(index) {
    const option = options[index];
    if (option) onChange(option.value);
    close();
  }

  // Move focus into the list when it opens, and keep the active option visible.
  useEffect(() => { if (open) listRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  // Click outside closes the list.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapperRef.current?.contains(e.target)) close(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function typeahead(key) {
    clearTimeout(typed.current.timer);
    typed.current.text += key.toLowerCase();
    typed.current.timer = setTimeout(() => { typed.current.text = ''; }, 600);
    const match = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
    if (match >= 0) setActive(match);
  }

  function onTriggerKey(e) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      openList(e.key === 'ArrowUp' ? options.length - 1 : undefined);
    } else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) {
      // Typing on the closed control opens it and jumps, like a native select.
      openList();
      typeahead(e.key);
    }
  }

  function onListKey(e) {
    const last = options.length - 1;
    const moves = {
      ArrowDown: () => setActive((i) => Math.min(last, i + 1)),
      ArrowUp: () => setActive((i) => Math.max(0, i - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      ' ': () => choose(active),
      Escape: () => close(),
    };
    if (moves[e.key]) { e.preventDefault(); e.stopPropagation(); moves[e.key](); return; }
    if (e.key === 'Tab') { close(false); return; }
    if (e.key.length === 1 && /\S/.test(e.key)) typeahead(e.key);
  }

  const labelId = `${id}-label`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

  return (
    <div className="field listbox" ref={wrapperRef}>
      <span id={labelId} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}{required && <span aria-hidden="true"> *</span>}
      </span>
      <button
        ref={triggerRef} id={`${id}-trigger`} type="button" className="listbox-trigger"
        aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-labelledby={`${labelId} ${id}-trigger`} aria-invalid={error ? true : undefined}
        aria-describedby={describedBy} disabled={disabled}
        onClick={() => (open ? close() : openList())} onKeyDown={onTriggerKey}
      >
        <span className={selected ? 'value' : 'value placeholder'}>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <ul
          ref={listRef} id={`${id}-list`} role="listbox" tabIndex={-1} className="listbox-popup"
          aria-labelledby={labelId} aria-activedescendant={`${id}-opt-${active}`} onKeyDown={onListKey}
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex;
            return (
              <li
                key={String(option.value)} id={`${id}-opt-${index}`} role="option"
                aria-selected={isSelected} data-active={index === active}
                className="listbox-option"
                onMouseMove={() => { if (index !== active) setActive(index); }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(index)}
              >
                <span>{option.label}</span>
                {isSelected && <Check size={16} aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
      {hint && !error && <span id={`${id}-hint`} className="field-hint">{hint}</span>}
      {error && (
        <span id={`${id}-error`} className="field-error">
          <CircleAlert size={14} aria-hidden="true" />{error}
        </span>
      )}
    </div>
  );
}
