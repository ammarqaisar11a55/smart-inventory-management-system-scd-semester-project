/*
 * components/ForecastChart.jsx - 12 months of actual sales as a smooth line,
 * then a dashed segment to next month's forecast point (drawn like the
 * Money component's balance chart). Hover or drag shows each month's value.
 * Plain SVG, so it themes from tokens.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useId, useState } from 'react';

import { formatMonth, formatNumber } from '../utils/format.js';

const easeOut = [0.23, 1, 0.32, 1];
const W = 600;
const H = 160;
const TOP = 52; // room above the line for the value label
const BOTTOM = 28;

const shortMonth = (m) => formatMonth(m).split(' ')[0].slice(0, 3);

export default function ForecastChart({ history, forecastMonth, predicted }) {
  const reduce = useReducedMotion();
  const gradientId = `fc-${useId().replace(/:/g, '')}`;
  const [hover, setHover] = useState(null);

  const points = [...history.map((h) => ({ ...h })), { month: forecastMonth, units: predicted, forecast: true }];
  const values = points.map((p) => p.units);
  const max = Math.max(...values, 1);
  const min = 0;
  const x = (i) => (i / (points.length - 1)) * W;
  const y = (v) => TOP + (1 - (v - min) / (max - min || 1)) * (H - TOP - BOTTOM);

  const curve = (list, offset = 0) => list.map((p, k) => {
    const i = k + offset;
    const px = x(i).toFixed(1);
    const py = y(p.units).toFixed(1);
    if (!k) return `M${px} ${py}`;
    const cx = ((x(i - 1) + x(i)) / 2).toFixed(1);
    return `C${cx} ${y(list[k - 1].units).toFixed(1)} ${cx} ${py} ${px} ${py}`;
  }).join(' ');

  const actual = curve(history);
  const area = `${actual} L${x(history.length - 1)} ${H - BOTTOM} L0 ${H - BOTTOM} Z`;
  const ahead = curve(points.slice(history.length - 1), history.length - 1);
  const morph = reduce ? { duration: 0 } : { duration: 0.45, ease: easeOut };
  const last = points.length - 1;

  function onMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.round(((event.clientX - box.left) / box.width) * last);
    setHover(Math.max(0, Math.min(last, i)));
  }

  const summary = `Units sold per month from ${formatMonth(history[0].month)} to ${formatMonth(history[history.length - 1].month)}: `
    + `${history.map((h) => h.units).join(', ')}. Forecast for ${formatMonth(forecastMonth)}: ${predicted}.`;
  const shown = hover ?? last;

  return (
    <div className="forecast-chart">
      <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.12" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={H - BOTTOM} y2={H - BOTTOM} className="fc-base" vectorEffect="non-scaling-stroke" />
        <motion.path initial={false} animate={{ d: area }} fill={`url(#${gradientId})`} transition={morph} />
        <motion.path initial={false} animate={{ d: actual }} fill="none" stroke="currentColor" strokeWidth={2}
          strokeLinejoin="round" vectorEffect="non-scaling-stroke" transition={morph} />
        <motion.path initial={false} animate={{ d: ahead }} fill="none" className="fc-ahead" strokeWidth={2}
          strokeDasharray="5 5" vectorEffect="non-scaling-stroke" transition={morph} />
        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={TOP / 2} y2={H - BOTTOM} stroke="currentColor" strokeOpacity={0.25}
            strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>

      {/* Dots and labels are HTML so they stay round and crisp at any width. */}
      <span className="fc-dot forecast" aria-hidden="true"
        style={{ left: `${(last / last) * 100}%`, top: `${(y(predicted) / H) * 100}%` }} />
      {hover !== null && hover !== last && (
        <span className="fc-dot" aria-hidden="true"
          style={{ left: `${(hover / last) * 100}%`, top: `${(y(points[hover].units) / H) * 100}%` }} />
      )}
      <span className="fc-tip" aria-hidden="true"
        style={{ left: `clamp(0rem, calc(${(shown / last) * 100}% - 4rem), calc(100% - 8rem))` }}>
        <span className="muted">{formatMonth(points[shown].month)}{points[shown].forecast ? ' forecast' : ''}</span>
        <strong className="num">{formatNumber(points[shown].units)} units</strong>
      </span>
      <div className="fc-axis" aria-hidden="true">
        {points.map((p, i) => (
          <span key={p.month} className={p.forecast ? 'is-forecast' : undefined}
            style={{ left: `${(i / last) * 100}%` }}>{i % 2 === 0 ? shortMonth(p.month) : ''}</span>
        ))}
      </div>
    </div>
  );
}
