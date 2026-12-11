/*
 * pages/Dashboard.jsx - Overview of the whole inventory.
 *
 * Layout (one thing leads): the total stock value is the hero figure; four
 * smaller stats sit under it; then the unread alerts, a top-selling bar chart
 * and a stock-value-by-category donut. Data comes from /analytics/* and /alerts.
 */
import { Boxes, CheckCheck, CircleX, Tags, TriangleAlert, Truck, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

import client, { errorMessage } from '../api/client.js';
import { notifyInventoryChanged } from '../components/AlertBadge.jsx';
import KpiCard from '../components/KpiCard.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/StateMessage.jsx';
import { useToast } from '../components/Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatDateTime, formatNumber, formatPKR } from '../utils/format.js';

const CHART_COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--color-chart-${n})`);
const AXIS_TICK = { fill: 'var(--color-chart-axis-label)', fontSize: 12 };
const RANGES = [7, 30, 90];

function ChartTooltip({ active, payload, valueFormat }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="chart-tooltip">
      <strong>{item.payload.name || item.payload.category_name}</strong>
      <div>{valueFormat(item.value)}</div>
    </div>
  );
}

function HeroPanel({ summary }) {
  return (
    <section className="card span-2" aria-labelledby="hero-label">
      <div className="hero-figure">
        <div>
          <p className="hero-label" id="hero-label"><Wallet size={18} aria-hidden="true" />Total stock value (at cost)</p>
          <p className="hero-value num">{formatPKR(summary.total_stock_value)}</p>
        </div>
        <p className="hero-meta">
          <span><strong className="num">{formatNumber(summary.total_stock_units)}</strong> units on hand</span>
          <span><strong className="num">{formatNumber(summary.total_products)}</strong> products</span>
          <span>Retail value <strong className="num">{formatPKR(summary.total_retail_value)}</strong></span>
        </p>
        <div className="stat-strip">
          <KpiCard label="Low stock" value={summary.low_stock_count} icon={TriangleAlert} tone="warning"
            hint={<Link to="/products?low_stock=true">View products</Link>} />
          <KpiCard label="Out of stock" value={summary.out_of_stock_count} icon={CircleX} tone="error" />
          <KpiCard label="Categories" value={summary.total_categories} icon={Tags} />
          <KpiCard label="Suppliers" value={summary.total_suppliers} icon={Truck} />
        </div>
      </div>
    </section>
  );
}

const ALERTS_PREVIEW = 4;

function AlertsPanel({ alerts, onRead, busyId }) {
  const [showAll, setShowAll] = useState(false);
  const list = alerts.data || [];
  const visible = showAll ? list : list.slice(0, ALERTS_PREVIEW);
  return (
    <section className="card" id="alerts" aria-labelledby="alerts-title">
      <div className="card-header">
        <div className="row">
          <h2 id="alerts-title">Low-stock alerts</h2>
          <span className="count-badge" aria-label={`${alerts.data?.length || 0} unread`}>{alerts.data?.length || 0}</span>
        </div>
      </div>
      {alerts.loading && !alerts.data && <LoadingRows rows={3} />}
      {alerts.error && <ErrorState message={alerts.error} onRetry={alerts.reload} />}
      {alerts.data && alerts.data.length === 0 && (
        <EmptyState title="All stock levels are healthy" message="Alerts appear here when a product reaches its reorder level." />
      )}
      {alerts.data?.length > 0 && (
        <ul className="alert-list">
          {visible.map((alert) => (
            <li key={alert.id} className="alert-item">
              <TriangleAlert size={18} aria-hidden="true" />
              <p className="alert-text">
                {alert.message}
                <span className="alert-time">{formatDateTime(alert.created_at)}</span>
              </p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRead(alert.id)}
                disabled={busyId === alert.id} aria-label={`Mark alert for ${alert.product_name} as read`}>
                <CheckCheck size={16} aria-hidden="true" />Mark read
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.length > ALERTS_PREVIEW && (
        <button type="button" className="btn btn-secondary btn-sm alerts-more" aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${list.length} alerts`}
        </button>
      )}
    </section>
  );
}

function TopSellingChart() {
  const [days, setDays] = useState(30);
  const top = useFetch(() => client.get('/analytics/top-selling', { params: { limit: 5, days } }), [days]);
  return (
    <section className="card" aria-labelledby="top-title">
      <div className="card-header">
        <div>
          <h2 id="top-title">Top-selling products</h2>
          <p>Units sold in the last {days} days</p>
        </div>
        <div className="segmented" role="group" aria-label="Time range">
          {RANGES.map((d) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>{d} days</button>
          ))}
        </div>
      </div>
      {top.loading && !top.data && <LoadingRows />}
      {top.error && <ErrorState message={top.error} onRetry={top.reload} />}
      {top.data?.length === 0 && <EmptyState title="No sales in this period" />}
      {top.data?.length > 0 && (
        <>
          <div className="chart-box" role="img"
            aria-label={`Bar chart: ${top.data.map((t) => `${t.name} ${t.units_sold} units`).join(', ')}`}>
            <ResponsiveContainer>
              <BarChart data={top.data} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke="var(--color-chart-grid)" />
                <XAxis type="number" tick={AXIS_TICK} stroke="var(--color-chart-axis-line)" />
                <YAxis type="category" dataKey="name" width={140} tick={AXIS_TICK} stroke="var(--color-chart-axis-line)" />
                <Tooltip cursor={{ fill: 'var(--color-interactive-hover-overlay)' }}
                  content={<ChartTooltip valueFormat={(v) => `${formatNumber(v)} units`} />} />
                <Bar dataKey="units_sold" fill="var(--color-chart-1)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}

function CategoryChart() {
  const breakdown = useFetch(() => client.get('/analytics/category-breakdown'), []);
  const rows = breakdown.data || [];
  const total = rows.reduce((sum, r) => sum + r.stock_value, 0);
  return (
    <section className="card" aria-labelledby="cat-title">
      <div className="card-header">
        <div>
          <h2 id="cat-title">Stock value by category</h2>
          <p>Quantity multiplied by cost price</p>
        </div>
      </div>
      {breakdown.loading && !breakdown.data && <LoadingRows />}
      {breakdown.error && <ErrorState message={breakdown.error} onRetry={breakdown.reload} />}
      {rows.length > 0 && (
        <div className="donut-layout">
          <div className="chart-box" aria-hidden="true">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={rows} dataKey="stock_value" nameKey="category_name" innerRadius="55%" outerRadius="85%"
                  paddingAngle={2} stroke="var(--color-surface-card)">
                  {rows.map((row, i) => <Cell key={row.category_id} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip valueFormat={formatPKR} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          {/* The legend lists every value as text, so the chart is readable without colour. */}
          <ul className="legend">
            {rows.map((row, i) => (
              <li key={row.category_id}>
                <span className="swatch" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} aria-hidden="true" />
                {row.category_name}
                <span className="legend-value">
                  {formatPKR(row.stock_value)} ({total ? Math.round((row.stock_value / total) * 100) : 0}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function Dashboard() {
  usePageTitle('Dashboard');
  const toast = useToast();
  const summary = useFetch(() => client.get('/analytics/summary'), []);
  const alerts = useFetch(() => client.get('/alerts'), []);
  const [busyId, setBusyId] = useState(null);

  async function markRead(id) {
    setBusyId(id);
    try {
      await client.put(`/alerts/${id}/read`);
      toast.success('Alert marked as read.');
      alerts.reload();
      summary.reload();
      notifyInventoryChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Live picture of stock on hand, alerts and sales.</p>
        </div>
        <Link className="btn btn-primary" to="/stock"><Boxes size={18} aria-hidden="true" />Record stock movement</Link>
      </div>
      {summary.error && <div className="card"><ErrorState message={summary.error} onRetry={summary.reload} /></div>}
      <div className="dash-grid">
        {summary.loading && !summary.data && <div className="card span-2"><LoadingRows rows={5} /></div>}
        {summary.data && <HeroPanel summary={summary.data} />}
        <TopSellingChart />
        <AlertsPanel alerts={alerts} onRead={markRead} busyId={busyId} />
        <div className="span-2"><CategoryChart /></div>
      </div>
    </>
  );
}
