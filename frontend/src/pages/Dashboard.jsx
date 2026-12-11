/*
 * pages/Dashboard.jsx - Overview of the whole inventory, laid out after the
 * "Money" dashboard component:
 *
 *   main column                          side column
 *   - stock value card (hero odometer,   - reorder watch (AI suggestions)
 *     category pills, 30-day sales)      - low-stock alerts (mark as read)
 *   - stock value by category (donut)
 *   - recent stock movements
 *
 * One category selection is shared by the pills, the donut and the feed.
 * Data: /analytics/summary, /analytics/category-breakdown, /analytics/daily-sales,
 * /stock/movements, /alerts, /ml/reorder-suggestions, /reports/monthly-sales.
 */
import { Check, CircleX, Package, Plus, ScanBarcode, TriangleAlert, Warehouse } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import client, { errorMessage } from '../api/client.js';
import { notifyInventoryChanged } from '../components/AlertBadge.jsx';
import { Tween } from '../components/Animated.jsx';
import AlertsCard from '../components/dashboard/AlertsCard.jsx';
import CategoryDonut from '../components/dashboard/CategoryDonut.jsx';
import MovementFeed from '../components/dashboard/MovementFeed.jsx';
import ReorderWatch from '../components/dashboard/ReorderWatch.jsx';
import StockValueCard from '../components/dashboard/StockValueCard.jsx';
import KpiCard from '../components/KpiCard.jsx';
import { ErrorState, LoadingRows } from '../components/StateMessage.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatNumber, formatPKR } from '../utils/format.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function monthFacts() {
  const now = new Date();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return {
    key: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    name: now.toLocaleDateString('en-PK', { month: 'long' }),
    daysLeft: monthEnd - now.getDate(),
  };
}

/** First-run checklist shown while a new shop has no products yet. */
function GettingStarted({ summary, shopName }) {
  const steps = [
    { done: summary.total_categories > 0, title: 'Add a category', text: 'For example Grocery or Beverages.', to: '/categories' },
    { done: summary.total_suppliers > 0, title: 'Add a supplier', text: 'Who you buy from, with a phone number.', to: '/suppliers' },
    { done: summary.total_products > 0, title: 'Add your first product', text: 'SKU, prices, quantity and reorder level.', to: '/products' },
    { done: false, title: 'Make your first sale', text: 'Ring it up at the point of sale.', to: '/pos' },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <section className="card onboarding" aria-labelledby="start-title">
      <div>
        <h2 id="start-title">Set up {shopName || 'your shop'}</h2>
        <p className="card-note">Your shop is empty. These four steps take a few minutes.</p>
      </div>
      <ol className="onboarding-steps">
        {steps.map((step, i) => (
          <li key={step.title} data-done={step.done || undefined} data-next={i === next || undefined}>
            <span className="onboarding-mark" aria-hidden="true">{step.done ? <Check size={14} /> : i + 1}</span>
            <span className="onboarding-text">
              <strong>{step.title}</strong>
              <span className="small muted">{step.done ? 'Done' : step.text}</span>
            </span>
            {!step.done && (
              <Link className={i === next ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} to={step.to}>
                {i === next ? 'Start' : 'Open'}<span className="visually-hidden">: {step.title}</span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Dashboard() {
  usePageTitle('Dashboard');
  const toast = useToast();
  const { user } = useAuth();
  const month = useMemo(monthFacts, []);
  const [categoryId, setCategoryId] = useState(null);
  const [alertStates, setAlertStates] = useState({});

  const summary = useFetch(() => client.get('/analytics/summary'), []);
  const breakdown = useFetch(() => client.get('/analytics/category-breakdown'), []);
  const daily = useFetch(() => client.get('/analytics/daily-sales', {
    params: { days: 30, ...(categoryId ? { category_id: categoryId } : {}) },
  }), [categoryId]);
  const movements = useFetch(() => client.get('/stock/movements', { params: { limit: 120 } }), []);
  const products = useFetch(() => client.get('/products', { params: { limit: 500 } }), []);
  const alerts = useFetch(() => client.get('/alerts'), []);
  const suggestions = useFetch(() => client.get('/ml/reorder-suggestions', { params: { only_needed: true } }), []);
  const monthSales = useFetch(() => client.get('/reports/monthly-sales', { params: { month: month.key } }), [month.key]);

  const productsById = useMemo(
    () => Object.fromEntries((products.data || []).map((p) => [p.id, p])),
    [products.data],
  );
  const categories = breakdown.data || [];
  const selectedCategory = categories.find((c) => c.category_id === categoryId) || null;

  // Pick a category from the pills or the donut; picking it again clears it.
  const pickCategory = (id) => setCategoryId((current) => (current === id ? null : id));

  // Jump to the alerts card when arriving from the bell (/#alerts).
  useEffect(() => {
    if (window.location.hash === '#alerts' && alerts.data) document.getElementById('alerts')?.scrollIntoView();
  }, [alerts.data]);

  async function markRead(id) {
    setAlertStates((s) => ({ ...s, [id]: 'working' }));
    try {
      await client.put(`/alerts/${id}/read`);
      setAlertStates((s) => ({ ...s, [id]: 'read' }));
      notifyInventoryChanged();
      summary.reload();
      // Leave the "Read" state visible for a moment, then drop the row.
      setTimeout(() => alerts.setData((list) => (list || []).filter((a) => a.id !== id)), 1200);
    } catch (err) {
      setAlertStates((s) => ({ ...s, [id]: undefined }));
      toast.error(errorMessage(err));
    }
  }

  const s = summary.data;
  const sold = monthSales.data;
  const firstName = (user?.name || '').split(' ')[0];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
          <p>
            {month.daysLeft} days left in {month.name}.
            {sold ? (
              <> You&apos;ve sold <strong><Tween value={sold.total_units} /></strong> units worth{' '}
                <strong><Tween value={sold.total_revenue} format={formatPKR} /></strong> so far this month.</>
            ) : ' Loading this month’s sales.'}
          </p>
        </div>
        <div className="row" style={{ gap: 'var(--space-2)' }}>
          <Link className="btn btn-secondary" to="/stock"><Plus size={16} aria-hidden="true" />Record stock movement</Link>
          <Link className="btn btn-primary" to="/pos"><ScanBarcode size={16} aria-hidden="true" />New sale</Link>
        </div>
      </div>

      {summary.error && <div className="card"><ErrorState message={summary.error} onRetry={summary.reload} /></div>}
      {!s && !summary.error && <div className="card"><LoadingRows rows={5} /></div>}
      {s && (
        <div className="stat-strip" role="group" aria-label="Inventory summary">
          <KpiCard label="Products" value={formatNumber(s.total_products)} icon={Package} />
          <KpiCard label="Units on hand" value={formatNumber(s.total_stock_units)} icon={Warehouse} />
          <KpiCard label="Low stock" value={s.low_stock_count} icon={TriangleAlert} tone="warning"
            hint={<Link to="/products?low_stock=true">View products</Link>} />
          <KpiCard label="Out of stock" value={s.out_of_stock_count} icon={CircleX} tone="error" />
        </div>
      )}

      {s && s.total_products === 0 && <GettingStarted summary={s} shopName={user?.shop_name} />}

      {s && s.total_products > 0 && (
      <div className="dash-grid">
        <div className="dash-col">
          {!daily.data && <div className="card"><LoadingRows rows={5} /></div>}
          {daily.data && (
            <StockValueCard categories={categories} selectedId={categoryId} onSelect={setCategoryId}
              totalValue={s.total_stock_value} days={daily.data} />
          )}
          {categories.length > 0 && (
            <CategoryDonut parts={categories} selectedId={categoryId} onPick={pickCategory} />
          )}
          {movements.error && <div className="card"><ErrorState message={movements.error} onRetry={movements.reload} /></div>}
          {movements.data && (
            <MovementFeed movements={movements.data} productsById={productsById}
              category={selectedCategory} onClearCategory={() => setCategoryId(null)} />
          )}
        </div>
        <div className="dash-col">
          <ReorderWatch suggestions={suggestions} productsById={productsById} />
          <AlertsCard alerts={alerts} productsById={productsById} states={alertStates} onRead={markRead} />
        </div>
      </div>
      )}
    </>
  );
}
