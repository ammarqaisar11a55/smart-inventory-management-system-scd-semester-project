/*
 * components/StockBadge.jsx - Stock status as icon + text (never colour alone).
 */
import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';

import { stockStatus } from '../utils/format.js';

const ICONS = { success: CircleCheck, warning: TriangleAlert, error: CircleX };

export default function StockBadge({ product }) {
  const { label, tone } = stockStatus(product);
  const Icon = ICONS[tone];
  return (
    <span className={`badge badge-${tone}`}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}
