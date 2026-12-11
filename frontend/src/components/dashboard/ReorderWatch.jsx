/*
 * components/dashboard/ReorderWatch.jsx - Products the AI forecast says to
 * reorder (ported from the Money component's budget rows).
 *
 * Each bar shows stock on hand against what next month needs
 * (forecast + reorder level). The thin marker is the reorder level.
 * Selecting a row opens Stock movements with that product ready to restock.
 */
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';

import ItemTile from '../ItemTile.jsx';
import { ErrorState, LoadingRows } from '../StateMessage.jsx';
import { formatNumber, formatPKR } from '../../utils/format.js';

export default function ReorderWatch({ suggestions, productsById }) {
  const reduce = useReducedMotion();
  const rows = (suggestions.data || []).slice(0, 5);

  return (
    <section className="card" aria-labelledby="watch-title">
      <div className="card-header" style={{ marginBottom: 0 }}>
        <h2 id="watch-title">Reorder watch</h2>
        <Link className="card-note" to="/reports">AI forecast</Link>
      </div>
      {suggestions.loading && !suggestions.data && <LoadingRows rows={3} />}
      {suggestions.error && <ErrorState message={suggestions.error} onRetry={suggestions.reload} />}
      {suggestions.data && rows.length === 0 && <p className="card-note" style={{ marginTop: 'var(--space-3)' }}>Every product covers next month&apos;s forecast.</p>}
      {rows.length > 0 && (
        <>
          <ul className="watch-list">
            {rows.map((s) => {
              const need = s.predicted_demand + s.reorder_level;
              const ratio = need ? Math.min(s.current_quantity / need, 1) : 1;
              const tone = s.current_quantity <= s.reorder_level ? 'danger' : 'warn';
              return (
                <li key={s.product_id}>
                  <Link className="watch-row" to={`/stock?product=${s.product_id}&type=IN`}
                    aria-label={`${s.name}: ${s.current_quantity} in stock of ${need} needed. Order ${s.suggested_order} units, about ${formatPKR(s.estimated_cost)}.`}>
                    <ItemTile name={s.name} category={productsById[s.product_id]?.category_name} />
                    <span className="watch-body">
                      <span className="watch-top">
                        <span className="watch-name">{s.name}</span>
                        <span className="watch-count">
                          <strong className="num">{formatNumber(s.current_quantity)}</strong>
                          <span className="muted"> of {formatNumber(need)}</span>
                        </span>
                      </span>
                      <span className="bar">
                        <motion.span className={`bar-fill ${tone}`} initial={false} animate={{ scaleX: ratio }}
                          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 26 }} />
                        <span className="bar-mark" aria-hidden="true" style={{ left: `${(s.reorder_level / (need || 1)) * 100}%` }} />
                      </span>
                      <span className={`watch-note ${tone}`}>
                        Order {formatNumber(s.suggested_order)} units · {formatPKR(s.estimated_cost)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="legend-mark"><span aria-hidden="true" />Reorder level</p>
        </>
      )}
    </section>
  );
}
