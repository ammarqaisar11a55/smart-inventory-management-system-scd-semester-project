/*
 * components/dashboard/CategoryDonut.jsx - Stock value by category as a
 * donut with an interactive legend (ported from the Money component's
 * spending donut). Hover or focus a row to highlight its slice; click to
 * filter the dashboard to that category. Every value is also written as
 * text, so the chart never relies on colour alone.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';

import { Tween } from '../Animated.jsx';
import { categoryStyle, toneVar } from '../../utils/categoryStyle.js';
import { formatPKR } from '../../utils/format.js';

const easeOut = [0.23, 1, 0.32, 1];

export default function CategoryDonut({ parts, selectedId, onPick }) {
  const reduce = useReducedMotion();
  const [focusId, setFocusId] = useState(null);
  const total = parts.reduce((sum, p) => sum + p.stock_value, 0);
  const highlight = focusId ?? selectedId;
  const focused = parts.find((p) => p.category_id === highlight);
  const gap = 1.4;
  let start = 0;

  return (
    <section className="card" aria-labelledby="donut-title">
      <div className="card-header" style={{ marginBottom: 0 }}>
        <h2 id="donut-title">Stock value by category</h2>
        <span className="card-note">Select a category to filter</span>
      </div>
      <div className="donut-wrap">
        <div className="donut">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="donut-track" cx="60" cy="60" r="48" fill="none" strokeWidth="14" />
            {parts.map((p) => {
              const pct = (p.stock_value / (total || 1)) * 100;
              const dash = Math.max(pct - gap, 0.5);
              const offset = -start;
              start += pct;
              return (
                <motion.circle key={p.category_id} cx="60" cy="60" r="48" fill="none" strokeWidth="14" pathLength={100}
                  stroke={toneVar(categoryStyle(p.category_name).tone)} initial={false}
                  animate={{ strokeDasharray: `${dash} ${100 - dash}`, strokeDashoffset: offset,
                    opacity: !highlight || highlight === p.category_id ? 1 : 0.3 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.35, ease: easeOut }}
                  style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
                  onClick={() => onPick(p.category_id)}
                  onPointerEnter={() => setFocusId(p.category_id)} onPointerLeave={() => setFocusId(null)} />
              );
            })}
          </svg>
          <div className="donut-center" aria-hidden="true">
            <span className="small muted">{focused ? focused.category_name : 'All stock'}</span>
            <span className="donut-value"><Tween value={focused ? focused.stock_value : total} format={formatPKR} /></span>
          </div>
        </div>
        <ul className="legend-list">
          {parts.map((p) => (
            <li key={p.category_id}>
              <button type="button" className="legend-btn" aria-pressed={selectedId === p.category_id}
                onClick={() => onPick(p.category_id)}
                onFocus={() => setFocusId(p.category_id)} onBlur={() => setFocusId(null)}
                onPointerEnter={() => setFocusId(p.category_id)} onPointerLeave={() => setFocusId(null)}>
                <span className="dot" style={{ background: toneVar(categoryStyle(p.category_name).tone) }} aria-hidden="true" />
                <span className="legend-name">{p.category_name}</span>
                <span className="legend-pct">{total ? Math.round((p.stock_value / total) * 100) : 0}%</span>
                <span className="legend-amt"><Tween value={p.stock_value} format={formatPKR} /></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
