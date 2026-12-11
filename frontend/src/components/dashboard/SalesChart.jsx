/*
 * components/dashboard/SalesChart.jsx - Smooth area chart of units sold per
 * day (ported from the Money component's BalanceChart). Hover or drag shows
 * the day, units and revenue. Drawn as plain SVG, so it themes from tokens.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useId, useState } from 'react';

import { formatNumber, formatPKR } from '../../utils/format.js';

const easeOut = [0.23, 1, 0.32, 1];
const W = 600;
const H = 120;
const PAD = 10;

const shortDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-PK', { month: 'short', day: 'numeric' });

export default function SalesChart({ days }) {
  const reduce = useReducedMotion();
  const gradientId = `sales-${useId().replace(/:/g, '')}`;
  const [hover, setHover] = useState(null);
  const series = days.map((d) => d.units);
  if (series.length < 2) return null;

  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const x = (i) => (i / (series.length - 1)) * W;
  const y = (v) => PAD + (1 - (v - min) / span) * (H - PAD - 30);

  // Smooth line: a cubic curve between each pair of points.
  const line = series.map((v, i) => {
    const px = x(i).toFixed(1);
    const py = y(v).toFixed(1);
    if (!i) return `M${px} ${py}`;
    const cx = ((x(i - 1) + x(i)) / 2).toFixed(1);
    return `C${cx} ${y(series[i - 1]).toFixed(1)} ${cx} ${py} ${px} ${py}`;
  }).join(' ');
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const morph = reduce ? { duration: 0 } : { duration: 0.45, ease: easeOut };

  function onMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.round(((event.clientX - box.left) / box.width) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, i)));
  }

  const total = series.reduce((a, b) => a + b, 0);
  const best = days.reduce((a, b) => (b.units > a.units ? b : a), days[0]);
  const summary = `Units sold per day over the last ${days.length} days: ${formatNumber(total)} in total, `
    + `highest ${formatNumber(best.units)} on ${shortDate(best.date)}.`;

  return (
    <div className="spark">
      <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path initial={false} animate={{ d: area }} fill={`url(#${gradientId})`} transition={morph} />
        <motion.path initial={false} animate={{ d: line }} fill="none" stroke="currentColor" strokeOpacity={0.8}
          strokeWidth={1.75} strokeLinejoin="round" vectorEffect="non-scaling-stroke" transition={morph} />
        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="currentColor" strokeOpacity={0.3}
            strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="spark-axis" aria-hidden="true">
        <span>{shortDate(days[0].date)}</span>
        <span>{shortDate(days[Math.floor((days.length - 1) / 2)].date)}</span>
        <span>Today</span>
      </div>
      {hover !== null && (
        <>
          <span className="spark-dot" aria-hidden="true"
            style={{ left: `${(hover / (series.length - 1)) * 100}%`, top: `${(y(series[hover]) / H) * 100}%` }} />
          <span className="spark-tip" aria-hidden="true"
            style={{ left: `clamp(0.5rem, calc(${(hover / (series.length - 1)) * 100}% - 4.5rem), calc(100% - 10rem))` }}>
            <span className="muted">{shortDate(days[hover].date)}</span>{' '}
            <strong className="num">{formatNumber(days[hover].units)} units</strong>{' '}
            <span className="muted num">{formatPKR(days[hover].revenue)}</span>
          </span>
        </>
      )}
    </div>
  );
}
