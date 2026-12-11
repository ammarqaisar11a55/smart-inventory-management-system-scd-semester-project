/*
 * components/Button.jsx - Button with a loading state.
 * While loading it keeps its colour, shows a spinner, sets aria-busy and
 * ignores clicks (so a form cannot be submitted twice).
 */
export default function Button({ variant = 'primary', size, loading = false, children, className = '', disabled, ...rest }) {
  const classes = ['btn', `btn-${variant}`, size === 'sm' ? 'btn-sm' : '', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} disabled={disabled} aria-busy={loading || undefined}
      {...rest} onClick={loading ? undefined : rest.onClick}>
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
