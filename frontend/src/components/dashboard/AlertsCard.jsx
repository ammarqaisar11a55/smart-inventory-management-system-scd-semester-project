/*
 * components/dashboard/AlertsCard.jsx - Unread low-stock alerts (ported from
 * the Money component's "Upcoming bills" list). Each row has a date tile and
 * a small "Mark read" button that animates idle -> working -> done.
 */
import { Check, TriangleAlert } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';

import { EmptyState, ErrorState, LoadingRows } from '../StateMessage.jsx';

const easeOut = [0.23, 1, 0.32, 1];
const PREVIEW = 5;

function MarkReadButton({ state, onClick, name }) {
  const reduce = useReducedMotion();
  return (
    <button type="button" className="pay-btn" disabled={Boolean(state)} onClick={onClick}
      aria-label={state === 'read' ? `Alert for ${name} marked as read` : `Mark alert for ${name} as read`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={state || 'idle'} className="row" style={{ gap: 'var(--space-1)' }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, filter: 'blur(0.125rem)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, filter: 'blur(0.125rem)' }}
          transition={{ duration: 0.18, ease: easeOut }}>
          {state === 'read' && <><Check size={12} aria-hidden="true" /> Read</>}
          {state === 'working' && (
            <span className="pay-dots" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} animate={reduce ? undefined : { opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12, ease: 'linear' }} />
              ))}
            </span>
          )}
          {!state && 'Mark read'}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export default function AlertsCard({ alerts, productsById, states, onRead }) {
  const [showAll, setShowAll] = useState(false);
  const list = alerts.data || [];
  const open = list.filter((a) => states[a.id] !== 'read').length;
  const visible = showAll ? list : list.slice(0, PREVIEW);

  return (
    <section className="card flush" id="alerts" aria-labelledby="alerts-title">
      <div className="card-head-pad">
        <h2 id="alerts-title">Low-stock alerts</h2>
        <span className="card-note">{open ? <><strong className="num">{open}</strong> open</> : 'All clear'}</span>
      </div>
      {alerts.loading && !alerts.data && <LoadingRows rows={3} />}
      {alerts.error && <ErrorState message={alerts.error} onRetry={alerts.reload} />}
      {alerts.data && list.length === 0 && (
        <EmptyState title="All stock levels are healthy" message="Alerts appear here when a product reaches its reorder level." />
      )}
      {list.length > 0 && (
        <ul className="alert-rows">
          {visible.map((a) => {
            const product = productsById[a.product_id];
            const created = new Date(a.created_at);
            const out = product && product.quantity === 0;
            return (
              <li key={a.id} className="alert-row" data-state={states[a.id] === 'read' ? 'read' : undefined}>
                <span className="date-tile" aria-hidden="true">
                  <span className="mon">{created.toLocaleDateString('en-PK', { month: 'short' })}</span>
                  <span className="day">{created.getDate()}</span>
                </span>
                <div className="alert-main">
                  <span className="alert-name">{a.product_name}</span>
                  <span className="alert-sub">
                    <TriangleAlert size={12} aria-hidden="true" className={out ? 'danger' : 'warn'} />
                    {product
                      ? <span className={out ? 'danger' : 'warn'}>{out ? 'Out of stock' : `${product.quantity} left`}</span>
                      : <span className="warn">Low stock</span>}
                    {product && <><span aria-hidden="true">·</span> reorder at {product.reorder_level}</>}
                  </span>
                </div>
                <div className="alert-side">
                  <MarkReadButton state={states[a.id]} name={a.product_name} onClick={() => onRead(a.id)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > PREVIEW && (
        <div className="feed-more">
          <button type="button" className="btn btn-secondary btn-sm" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show fewer' : `Show all ${list.length}`}
          </button>
        </div>
      )}
    </section>
  );
}
