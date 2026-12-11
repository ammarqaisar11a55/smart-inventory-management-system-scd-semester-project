/*
 * pages/Reports.jsx - Reports and AI forecast.
 *
 * Sections:
 *   1. Demand forecast for one product (GET /ml/forecast/{id}) with a chart
 *      of the last 3 months next to the prediction.
 *   2. Reorder suggestions (GET /ml/reorder-suggestions).
 *   3. Model accuracy (GET /ml/metrics).
 *   4. Monthly sales report (GET /reports/monthly-sales?month=YYYY-MM).
 *   5. Slow-moving products (GET /analytics/slow-moving).
 *   + CSV stock report download (GET /reports/stock?format=csv).
 */
import { Download, LineChart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import client, { errorMessage } from '../api/client.js';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import KpiCard from '../components/KpiCard.jsx';
import Listbox from '../components/Listbox.jsx';
import { ErrorState, LoadingRows } from '../components/StateMessage.jsx';
import { useToast } from '../components/Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatMonth, formatNumber, formatPKR, lastCompleteMonth } from '../utils/format.js';

const AXIS_TICK = { fill: 'var(--color-chart-axis-label)', fontSize: 12 };

/** 'YYYY-MM' shifted by n months. */
function shiftMonth(yyyyMm, n) {
  const [y, m] = yyyyMm.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function ForecastPanel({ products }) {
  const [productId, setProductId] = useState('');
  useEffect(() => { if (!productId && products.length) setProductId(String(products[0].id)); }, [products, productId]);
  const forecast = useFetch(
    () => (productId ? client.get(`/ml/forecast/${productId}`) : Promise.resolve({ data: null })),
    [productId],
  );
  const f = forecast.data;
  const chartData = f ? [
    { month: shiftMonth(f.forecast_month, -3), units: Math.max(0, Math.round(3 * f.features.rolling_mean_3 - f.features.lag_1 - f.features.lag_2)) },
    { month: shiftMonth(f.forecast_month, -2), units: f.features.lag_2 },
    { month: shiftMonth(f.forecast_month, -1), units: f.features.lag_1 },
    { month: f.forecast_month, units: f.predicted_demand, forecast: true },
  ] : [];

  return (
    <section className="card" aria-labelledby="forecast-title">
      <div className="card-header">
        <div>
          <h2 id="forecast-title">Demand forecast</h2>
          <p>Linear Regression on the last three months of sales</p>
        </div>
      </div>
      <div className="stack">
        <Listbox label="Product" value={productId} onChange={setProductId}
          options={products.map((p) => ({ value: String(p.id), label: `${p.sku}  ${p.name}` }))} />
        {forecast.loading && !f && <LoadingRows rows={3} />}
        {forecast.error && <ErrorState message={forecast.error} onRetry={forecast.reload} />}
        {f && (
          <>
            <div>
              <p className="hero-label"><LineChart size={18} aria-hidden="true" />Predicted units for {formatMonth(f.forecast_month)}</p>
              <p className="hero-value num">{formatNumber(f.predicted_demand)}</p>
            </div>
            <div className="chart-box" role="img"
              aria-label={`Units sold: ${chartData.map((d) => `${formatMonth(d.month)} ${d.units}${d.forecast ? ' (forecast)' : ''}`).join(', ')}`}>
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 8, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" />
                  <XAxis dataKey="month" tick={AXIS_TICK} stroke="var(--color-chart-axis-line)"
                    tickFormatter={(m) => formatMonth(m).split(' ')[0].slice(0, 3)} />
                  <YAxis tick={AXIS_TICK} stroke="var(--color-chart-axis-line)" width={48} />
                  <Tooltip cursor={{ fill: 'var(--color-interactive-hover-overlay)' }}
                    content={({ active, payload }) => (active && payload?.length ? (
                      <div className="chart-tooltip">
                        <strong>{formatMonth(payload[0].payload.month)}</strong>
                        <div>{formatNumber(payload[0].value)} units{payload[0].payload.forecast ? ' (forecast)' : ''}</div>
                      </div>
                    ) : null)} />
                  <Bar dataKey="units" radius={[4, 4, 0, 0]}>
                    {chartData.map((d) => (
                      <Cell key={d.month} fill={d.forecast ? 'var(--color-chart-2)' : 'var(--color-chart-1)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="small muted">The last bar is the forecast; the first three are actual sales.</p>
          </>
        )}
      </div>
    </section>
  );
}

function MetricsPanel() {
  const metrics = useFetch(() => client.get('/ml/metrics'), []);
  const m = metrics.data;
  return (
    <section className="card" aria-labelledby="metrics-title">
      <div className="card-header">
        <div>
          <h2 id="metrics-title">Model accuracy</h2>
          <p>{m ? `Tested on ${m.test_months.map(formatMonth).join(' and ')} (${m.test_rows} rows)` : 'Held-out test months'}</p>
        </div>
      </div>
      {metrics.loading && !m && <LoadingRows rows={2} />}
      {metrics.error && <ErrorState message={metrics.error} onRetry={metrics.reload} />}
      {m && (
        <div className="metric-row">
          <KpiCard label="MAE" value={m.mae.toFixed(1)} hint="units off, on average" />
          <KpiCard label="RMSE" value={m.rmse.toFixed(1)} hint="penalises big misses" />
          <KpiCard label="R squared" value={m.r2.toFixed(3)} hint="1.0 is a perfect fit" />
        </div>
      )}
      {m && (
        <dl className="facts">
          <dt>Model</dt><dd>scikit-learn {m.model} in a Pipeline</dd>
          <dt>Training rows</dt><dd>{m.train_rows} product-months</dd>
          <dt>Features</dt><dd>{m.features.join(', ')}</dd>
          <dt>Trained</dt><dd>{new Date(m.trained_at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}</dd>
        </dl>
      )}
    </section>
  );
}

function ReorderPanel() {
  const [onlyNeeded, setOnlyNeeded] = useState(true);
  const suggestions = useFetch(() => client.get('/ml/reorder-suggestions', { params: { only_needed: onlyNeeded } }), [onlyNeeded]);
  const totalCost = (suggestions.data || []).reduce((sum, s) => sum + s.estimated_cost, 0);
  const columns = [
    { key: 'sku', header: 'SKU', render: (s) => <span className="mono">{s.sku}</span> },
    { key: 'name', header: 'Product' },
    { key: 'current_quantity', header: 'In stock', align: 'right' },
    { key: 'reorder_level', header: 'Reorder level', align: 'right' },
    { key: 'predicted_demand', header: 'Forecast', align: 'right', render: (s) => formatNumber(s.predicted_demand) },
    { key: 'suggested_order', header: 'Order', align: 'right', render: (s) => <strong>{formatNumber(s.suggested_order)}</strong> },
    { key: 'estimated_cost', header: 'Est. cost', align: 'right', render: (s) => formatPKR(s.estimated_cost) },
  ];
  return (
    <section className="stack" aria-labelledby="reorder-title">
      <div className="card-header">
        <div>
          <h2 id="reorder-title">Reorder suggestions</h2>
          <p className="small muted">Order = forecast + reorder level minus current stock.
            {suggestions.data ? ` Estimated total ${formatPKR(totalCost)}.` : ''}</p>
        </div>
        <label className="check">
          <input type="checkbox" checked={onlyNeeded} onChange={(e) => setOnlyNeeded(e.target.checked)} />
          Only products that need ordering
        </label>
      </div>
      <DataTable caption="Reorder suggestions" columns={columns} rows={suggestions.data} rowKey="product_id"
        loading={suggestions.loading} error={suggestions.error} onRetry={suggestions.reload}
        emptyTitle="Nothing to reorder" emptyMessage="Every product covers next month's forecast." />
    </section>
  );
}

function MonthlySalesPanel() {
  const [month, setMonth] = useState(lastCompleteMonth());
  const report = useFetch(
    () => (/^\d{4}-\d{2}$/.test(month) ? client.get('/reports/monthly-sales', { params: { month } }) : Promise.resolve({ data: null })),
    [month],
  );
  const r = report.data;
  const columns = [
    { key: 'sku', header: 'SKU', render: (i) => <span className="mono">{i.sku}</span> },
    { key: 'name', header: 'Product' },
    { key: 'units_sold', header: 'Units sold', align: 'right', render: (i) => formatNumber(i.units_sold) },
    { key: 'revenue', header: 'Revenue', align: 'right', render: (i) => formatPKR(i.revenue) },
  ];
  return (
    <section className="stack" aria-labelledby="monthly-title">
      <div className="card-header">
        <div>
          <h2 id="monthly-title">Monthly sales report</h2>
          <p className="small muted">{r ? `${formatNumber(r.total_units)} units and ${formatPKR(r.total_revenue)} revenue in ${formatMonth(r.month)}` : 'Units sold and revenue per product'}</p>
        </div>
        <div style={{ minWidth: '12rem' }}>
          <Field label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} hint="Format YYYY-MM" />
        </div>
      </div>
      <DataTable caption="Monthly sales" columns={columns} rows={r?.items} rowKey="product_id"
        loading={report.loading} error={report.error} onRetry={report.reload} pageSize={10}
        emptyTitle="No sales recorded in this month" />
    </section>
  );
}

function SlowMovingPanel() {
  const slow = useFetch(() => client.get('/analytics/slow-moving', { params: { days: 60, threshold: 10 } }), []);
  const columns = [
    { key: 'sku', header: 'SKU', render: (s) => <span className="mono">{s.sku}</span> },
    { key: 'name', header: 'Product' },
    { key: 'units_sold', header: 'Sold in 60 days', align: 'right' },
    { key: 'quantity', header: 'In stock', align: 'right' },
    { key: 'stock_value', header: 'Money tied up', align: 'right', render: (s) => formatPKR(s.stock_value) },
  ];
  return (
    <section className="stack" aria-labelledby="slow-title">
      <div>
        <h2 id="slow-title">Slow-moving products</h2>
        <p className="small muted">Sold 10 units or fewer in the last 60 days</p>
      </div>
      <DataTable caption="Slow-moving products" columns={columns} rows={slow.data} rowKey="product_id"
        loading={slow.loading} error={slow.error} onRetry={slow.reload} emptyTitle="No slow movers" />
    </section>
  );
}

export default function Reports() {
  usePageTitle('Reports and forecast');
  const toast = useToast();
  const products = useFetch(() => client.get('/products', { params: { limit: 500 } }), []);
  const [downloading, setDownloading] = useState(false);

  async function downloadCsv() {
    setDownloading(true);
    try {
      const response = await client.get('/reports/stock', { params: { format: 'csv' }, responseType: 'blob' });
      const name = response.headers['content-disposition']?.match(/filename="(.+)"/)?.[1] || 'stock_report.csv';
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`${name} downloaded.`);
    } catch (err) {
      toast.error(errorMessage(err), 'Download failed');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Reports and forecast</h1>
          <p>What sold, what will sell next month, and what to order.</p>
        </div>
        <Button variant="secondary" loading={downloading} onClick={downloadCsv}>
          <Download size={18} aria-hidden="true" />Download stock report (CSV)
        </Button>
      </div>
      <div className="dash-grid">
        <ForecastPanel products={products.data || []} />
        <MetricsPanel />
        <div className="span-2"><ReorderPanel /></div>
        <div className="span-2"><MonthlySalesPanel /></div>
        <div className="span-2"><SlowMovingPanel /></div>
      </div>
    </>
  );
}
