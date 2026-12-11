/*
 * pages/Categories.jsx - CRUD for categories, built on the shared CrudPage,
 * with each category's stock merged into the table: colour, units on hand,
 * stock value (quantity x cost price) and its share of the total.
 * Stock figures come from GET /analytics/category-breakdown and refresh
 * after any stock or product change.
 */
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';

import client from '../api/client.js';
import CrudPage from '../components/CrudPage.jsx';
import useFetch from '../hooks/useFetch.js';
import { INVENTORY_CHANGED } from '../hooks/useUnreadAlerts.js';
import { categoryStyle, toneVar } from '../utils/categoryStyle.js';
import { formatNumber, formatPKR } from '../utils/format.js';

const FIELDS = [
  { key: 'name', label: 'Name', required: true, full: true },
  { key: 'description', label: 'Description', as: 'textarea', full: true },
];

export default function Categories() {
  const breakdown = useFetch(() => client.get('/analytics/category-breakdown'), []);
  const { reload } = breakdown;

  useEffect(() => {
    window.addEventListener(INVENTORY_CHANGED, reload);
    return () => window.removeEventListener(INVENTORY_CHANGED, reload);
  }, [reload]);

  const stock = useMemo(
    () => Object.fromEntries((breakdown.data || []).map((b) => [b.category_id, b])),
    [breakdown.data],
  );
  const total = (breakdown.data || []).reduce((sum, b) => sum + b.stock_value, 0);

  const columns = [
    {
      key: 'name', header: 'Category', render: (c) => (
        <span className="row" style={{ gap: 'var(--space-3)', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <span className="dot" style={{ background: toneVar(categoryStyle(c.name).tone), marginTop: 'var(--space-2)' }} aria-hidden="true" />
          <span>
            <Link to={`/products?category_id=${c.id}`} title={`View ${c.name} products`}><strong>{c.name}</strong></Link>
            <br /><span className="small muted">{c.description || 'No description'}</span>
          </span>
        </span>
      ),
    },
    { key: 'product_count', header: 'Products', align: 'right' },
    { key: 'units', header: 'Units on hand', align: 'right', render: (c) => formatNumber(stock[c.id]?.total_units) },
    { key: 'value', header: 'Stock value', align: 'right', render: (c) => formatPKR(stock[c.id]?.stock_value) },
    {
      key: 'share', header: 'Share of value', render: (c) => {
        const pct = total ? Math.round(((stock[c.id]?.stock_value || 0) / total) * 100) : 0;
        return (
          <span className="share">
            <span className="bar" aria-hidden="true">
              <span className="bar-fill" style={{ transform: `scaleX(${pct / 100})`, background: toneVar(categoryStyle(c.name).tone) }} />
            </span>
            <span className="num small">{pct}%</span>
          </span>
        );
      },
    },
  ];

  return (
    <CrudPage
      title="Categories"
      intro={breakdown.data
        ? `${breakdown.data.length} categories holding ${formatPKR(total)} of stock at cost.`
        : 'Group products so reports and filters stay organised.'}
      resource="/categories" noun="category" fields={FIELDS} columns={columns}
    />
  );
}
