/*
 * components/dashboard/StockValueCard.jsx - The hero card (ported from the
 * Money component's balance card): category pills with a sliding highlight,
 * the stock value as a rolling odometer, units sold in 30 days, and the
 * daily sales chart for the selected category.
 */
import { motion, useReducedMotion } from 'motion/react';

import { Odometer, Tween } from '../Animated.jsx';
import { formatPKR } from '../../utils/format.js';
import SalesChart from './SalesChart.jsx';

const spring = { type: 'spring', stiffness: 520, damping: 46, mass: 1 };

export default function StockValueCard({ categories, selectedId, onSelect, totalValue, days }) {
  const reduce = useReducedMotion();
  const selected = categories.find((c) => c.category_id === selectedId);
  const value = selected ? selected.stock_value : totalValue;
  const sold = days.reduce((sum, d) => sum + d.units, 0);
  const pills = [{ category_id: null, category_name: 'All categories' }, ...categories];

  return (
    <section className="card flush" aria-label="Stock value">
      <div className="stack" style={{ padding: 'var(--space-4) var(--space-4) 0', gap: 'var(--space-4)' }}>
        <div className="pill-group" role="group" aria-label="Category">
          {pills.map((p) => {
            const active = p.category_id === (selected?.category_id ?? null);
            return (
              <button key={p.category_id ?? 'all'} type="button" className="pill" aria-pressed={active}
                onClick={() => onSelect(p.category_id)}>
                {active && <motion.span className="pill-indicator" layoutId="category-pill"
                  transition={reduce ? { duration: 0 } : spring} />}
                {p.category_name}
              </button>
            );
          })}
        </div>
        <div className="hero-row">
          <div className="stack" style={{ gap: 'var(--space-2)' }}>
            <span className="hero-label">{selected ? `${selected.category_name} stock value` : 'Total stock value (at cost)'}</span>
            <span className="hero-value"><Odometer value={Math.round(value)} format={formatPKR} /></span>
          </div>
          <span className={`badge badge-lg ${sold > 0 ? 'badge-success' : 'badge-neutral'}`}>
            <Tween value={sold} format={(n) => `${Math.round(n).toLocaleString('en-PK')} units sold`} />
            <span className="soft">in 30 days</span>
          </span>
        </div>
      </div>
      <SalesChart days={days} />
    </section>
  );
}
