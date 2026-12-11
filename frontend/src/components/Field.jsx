/*
 * components/Field.jsx - Label + input + hint/error, wired together with
 * htmlFor / aria-describedby so screen readers read the label and the error.
 */
import { CircleAlert } from 'lucide-react';
import { useId } from 'react';

export default function Field({ label, error, hint, id, as = 'input', required, ...inputProps }) {
  const autoId = useId();
  const inputId = id || autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  const Tag = as;
  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        {label}{required && <span aria-hidden="true"> *</span>}
      </label>
      <Tag id={inputId} className="input" aria-invalid={error ? true : undefined}
        aria-describedby={describedBy} required={required} {...inputProps} />
      {hint && !error && <span id={hintId} className="field-hint">{hint}</span>}
      {error && (
        <span id={errorId} className="field-error">
          <CircleAlert size={14} aria-hidden="true" />{error}
        </span>
      )}
    </div>
  );
}
