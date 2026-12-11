/*
 * components/PasswordField.jsx - Password input with a show/hide button.
 * The button is a real toggle (aria-pressed) with a clear label, so screen
 * reader users know whether the password is visible.
 */
import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

export default function PasswordField({ label = 'Password', value, onChange, error, hint, autoComplete, required }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [hint && !error && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      <div className="password-wrap">
        <input id={id} className="input" type={visible ? 'text' : 'password'} value={value} onChange={onChange}
          autoComplete={autoComplete} required={required} aria-invalid={error ? true : undefined}
          aria-describedby={describedBy} />
        <button type="button" className="password-toggle" onClick={() => setVisible((v) => !v)}
          aria-pressed={visible} aria-label={visible ? 'Hide password' : 'Show password'} title={visible ? 'Hide password' : 'Show password'}>
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </div>
      {hint && !error && <span id={`${id}-hint`} className="field-hint">{hint}</span>}
      {error && <span id={`${id}-error`} className="field-error"><CircleAlert size={14} aria-hidden="true" />{error}</span>}
    </div>
  );
}
