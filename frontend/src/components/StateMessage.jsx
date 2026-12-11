/*
 * components/StateMessage.jsx - The shared empty / error / loading views,
 * so every table and panel explains what is happening and what to do next.
 */
import { CircleAlert, Inbox, RotateCw } from 'lucide-react';

export function EmptyState({ title = 'Nothing here yet', message, action }) {
  return (
    <div className="state">
      <span className="state-icon"><Inbox size={18} aria-hidden="true" /></span>
      <p className="state-title">{title}</p>
      {message && <p className="small">{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state" data-tone="error" role="alert">
      <span className="state-icon"><CircleAlert size={18} aria-hidden="true" /></span>
      <p className="state-title">Could not load this data</p>
      <p className="small">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RotateCw size={16} aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 4 }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading" style={{ padding: 'var(--space-4)' }}>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" />)}
    </div>
  );
}
