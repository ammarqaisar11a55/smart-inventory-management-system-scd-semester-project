/*
 * pages/Reports.jsx - Reports and AI forecast, split into four tabs so only
 * one view is on screen at a time (pill tabs, as in the Money component):
 *
 *   Forecast       GET /ml/forecast/{id} + GET /ml/metrics
 *   Reorder        GET /ml/reorder-suggestions
 *   Monthly sales  GET /reports/monthly-sales?month=YYYY-MM
 *   Slow movers    GET /analytics/slow-moving
 *
 * The CSV stock report (GET /reports/stock?format=csv) downloads from the header.
 */
import { ChartColumn, Download, LineChart, ShoppingCart, Snail } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

import client, { errorMessage } from '../api/client.js';
import { Odometer } from '../components/Animated.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import ForecastChart from '../components/ForecastChart.jsx';
import ItemTile from '../components/ItemTile.jsx';
import KpiCard from '../components/KpiCard.jsx';
import Listbox from '../components/Listbox.jsx';
import { ErrorState, LoadingRows } from '../components/StateMessage.jsx';
import Tabs from '../components/Tabs.jsx';
import { useToast } from '../components/Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatMonth, formatNumber, formatPKR, lastCompleteMonth } from '../utils/format.js';

const TABS = [
  { id: 'forecast', label: 'Forecast', icon: LineChart },
  { id: 'reorder', label: 'Reorder', icon: ShoppingCart },
  { id: 'monthly', label: 'Monthly sales', icon: ChartColumn },
  { id: 'slow', label: 'Slow movers', icon: Snail },
];

/** A product name cell with its tinted tile, shared by the report tables. */
function ProductCell({ name, category }) {
  return (
    <span className="row" style={{ gap: 'var(--space-3)', flexWrap: 'nowrap' }}>
      <ItemTile name={name} category={category} />
      <span>{name}</span>
    </span>
  );
}

/* ------------------------------------------------------------- Forecast tab */
function ForecastTab({ products }) {
  const [productId, setProductId] = useState('');
  useEffect(() => { if (!productId && products.length) setProductId(String(products[0].id)); }, [products, productId]);
  const forecast = useFetch(
    () => (productId ? client.get(`/ml/forecast/${productId}`) : Promise.resolve({ data: null })),
    [productId],
  );
  const metrics = useFetch(() => client.get('/ml/metrics'), []);
  const f = forecast.data;
  const m = metrics.data;
  const change = f && f.features.lag_1 ? Math.round(((f.predicted_demand - f.features.lag_1) / f.features.lag_1) * 100) : null;
  // Same rule as /ml/reorder-suggestions: forecast + reorder level - stock on hand.
  const product = products.find((p) => String(p.id) === productId);
  const orderNow = f && product ? Math.max(0, f.predicted_demand + product.reorder_level - product.quantity) : null;

  return (
    <div className="report-grid">
      <section className="card" aria-labelledby="forecast-title">
        <div className="card-header forecast-head">
          <div>
            <h2 id="forecast-title">Demand forecast</h2>
            <p className="card-note">Next month&apos;s units, predicted from the last three months of sales</p>
          </div>
          <div className="forecast-picker">
            <Listbox label="Product" hideLabel value={productId} onChange={setProductId}
              options={products.map((p) => ({ value: String(p.id), label: `${p.sku}  ${p.name}` }))} />
          </div>
        </div>
        {forecast.loading && !f && <LoadingRows rows={4} />}
        {forecast.error && <ErrorState message={forecast.error} onRetry={forecast.reload} />}
        {f && (
          <div className="forecast-body">
            <div className="forecast-figure">
              <span className="hero-label">{formatMonth(f.forecast_month)} forecast</span>
              <span className="hero-value"><Odometer value={f.predicted_demand} format={formatNumber} /></span>
              <span className="row" style={{ gap: 'var(--space-2)' }}>
                <span className="muted small">units</span>
                {change !== null && (
                  <span className={`badge ${change >= 0 ? 'badge-success' : 'badge-neutral'}`}>
                    {change >= 0 ? '+' : '\u2212'}{Math.abs(change)}% <span className="soft">vs last month</span>
                  </span>
                )}
              </span>
              <dl className="forecast-facts">
                <div><dt>Last month</dt><dd className="num">{formatNumber(f.features.lag_1)}</dd></div>
                <div><dt>3-month average</dt><dd className="num">{formatNumber(Math.round(f.features.rolling_mean_3))}</dd></div>
                <div>
                  <dt>Order now</dt>
                  <dd className="num">{orderNow === null ? 'n/a' : formatNumber(orderNow)}</dd>
                </div>
              </dl>
            </div>
            <ForecastChart history={f.history} forecastMonth={f.forecast_month} predicted={f.predicted_demand} />
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="metrics-title">
        <div className="card-header">
          <h2 id="metrics-title">Model accuracy</h2>
          <span className="card-note">{m ? `Tested on ${m.test_months.map(formatMonth).join(' and ')}` : 'Held-out months'}</span>
        </div>
        {metrics.loading && !m && <LoadingRows rows={2} />}
        {metrics.error && <ErrorState message={metrics.error} onRetry={metrics.reload} />}
        {m && (
          <>
            <div className="metric-row">
              <KpiCard label="R squared" value={m.r2.toFixed(3)} hint="1.0 is a perfect fit" />
              <KpiCard label="MAE" value={m.mae.toFixed(1)} hint="units off on average" />
              <KpiCard label="RMSE" value={m.rmse.toFixed(1)} hint="punishes big misses" />
            </div>
            <dl className="facts">
              <dt>Model</dt><dd>scikit-learn {m.model}</dd>
              <dt>Training rows</dt><dd>{m.train_rows} product-months, {m.test_rows} test rows</dd>
              <dt>Features</dt><dd>{m.features.join(', ')}</dd>
            </dl>
          </>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------- Reorder tab */
function ReorderTab({ productsById }) {
  const [onlyNeeded, setOnlyNeeded] = useState(true);
  const suggestions = useFetch(() => client.get('/ml/reorder-suggestions', { params: { only_needed: onlyNeeded } }), [onlyNeeded]);
  const rows = suggestions.data || [];
  const totalCost = rows.reduce((sum, s) => sum + s.estimated_cost, 0);
  const totalUnits = rows.reduce((sum, s) => sum + s.suggested_order, 0);
  const columns = [
    { key: 'name', header: 'Product', render: (s) => <ProductCell name={s.name} category={productsById[s.product_id]?.category_name} /> },
    { key: 'current_quantity', header: 'In stock', align: 'right' },
    { key: 'reorder_level', header: 'Reorder level', align: 'right' },
    { key: 'predicted_demand', header: 'Forecast', align: 'right', render: (s) => formatNumber(s.predicted_demand) },
    { key: 'suggested_order', header: 'Order', align: 'right', render: (s) => <strong>{formatNumber(s.suggested_order)}</strong> },
    { key: 'estimated_cost', header: 'Est. cost', align: 'right', render: (s) => formatPKR(s.estimated_cost) },
  ];
  return (
    <section className="card flush" aria-labelledby="reorder-title">
      <div className="card-head-pad wrap">
        <div>
          <h2 id="reorder-title">Reorder suggestions</h2>
          <p className="card-note">Order = next month&apos;s forecast + reorder level &minus; current stock</p>
        </div>
        <label className="check">
          <input type="checkbox" checked={onlyNeeded} onChange={(e) => setOnlyNeeded(e.target.checked)} />
          Only products that need ordering
        </label>
      </div>
      {suggestions.data && (
        <div className="summary-line">
          <span><strong className="num">{rows.length}</strong> products</span>
          <span><strong className="num">{formatNumber(totalUnits)}</strong> units to order</span>
          <span>about <strong className="num">{formatPKR(totalCost)}</strong></span>
        </div>
      )}
      <DataTable bare caption="Reorder suggestions" columns={columns} rows={suggestions.data} rowKey="product_id"
        loading={suggestions.loading} error={suggestions.error} onRetry={suggestions.reload}
        emptyTitle="Nothing to reorder" emptyMessage="Every product covers next month's forecast." />
    </section>
  );
}

/* ------------------------------------------------------------- Monthly sales tab */
function MonthlyTab({ productsById }) {
  const [month, setMonth] = useState(lastCompleteMonth());
  const report = useFetch(
    () => (/^\d{4}-\d{2}$/.test(month) ? client.get('/reports/monthly-sales', { params: { month } }) : Promise.resolve({ data: null })),
    [month],
  );
  const r = report.data;
  const columns = [
    { key: 'name', header: 'Product', render: (i) => <ProductCell name={i.name} category={productsById[i.product_id]?.category_name} /> },
    { key: 'units_sold', header: 'Units sold', align: 'right', render: (i) => formatNumber(i.units_sold) },
    { key: 'revenue', header: 'Revenue', align: 'right', render: (i) => formatPKR(i.revenue) },
  ];
  return (
    <section className="card flush" aria-labelledby="monthly-title">
      <div className="card-head-pad wrap">
        <div>
          <h2 id="monthly-title">Monthly sales report</h2>
          <p className="card-note">Units sold and revenue per product</p>
        </div>
        <div style={{ width: '12rem' }}>
          <Field label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      {r && (
        <div className="summary-line">
          <span>{formatMonth(r.month)}</span>
          <span><strong className="num">{formatNumber(r.total_units)}</strong> units</span>
          <span><strong className="num">{formatPKR(r.total_revenue)}</strong> revenue</span>
        </div>
      )}
      <DataTable bare caption="Monthly sales" columns={columns} rows={r?.items} rowKey="product_id"
        loading={report.loading} error={report.error} onRetry={report.reload}
        emptyTitle="No sales recorded in this month" />
    </section>
  );
}

/* ------------------------------------------------------------- Slow movers tab */
function SlowTab({ productsById }) {
  const slow = useFetch(() => client.get('/analytics/slow-moving', { params: { days: 60, threshold: 10 } }), []);
  const tied = (slow.data || []).reduce((sum, s) => sum + s.stock_value, 0);
  const columns = [
    { key: 'name', header: 'Product', render: (s) => <ProductCell name={s.name} category={productsById[s.product_id]?.category_name} /> },
    { key: 'units_sold', header: 'Sold in 60 days', align: 'right' },
    { key: 'quantity', header: 'In stock', align: 'right' },
    { key: 'stock_value', header: 'Money tied up', align: 'right', render: (s) => formatPKR(s.stock_value) },
  ];
  return (
    <section className="card flush" aria-labelledby="slow-title">
      <div className="card-head-pad wrap">
        <div>
          <h2 id="slow-title">Slow-moving products</h2>
          <p className="card-note">Sold 10 units or fewer in the last 60 days</p>
        </div>
      </div>
      {slow.data && (
        <div className="summary-line">
          <span><strong className="num">{slow.data.length}</strong> products</span>
          <span><strong className="num">{formatPKR(tied)}</strong> tied up in stock</span>
        </div>
      )}
      <DataTable bare caption="Slow-moving products" columns={columns} rows={slow.data} rowKey="product_id"
        loading={slow.loading} error={slow.error} onRetry={slow.reload} emptyTitle="No slow movers" />
    </section>
  );
}

export default function Reports() {
  usePageTitle('Reports and forecast');
  const toast = useToast();
  const tabsId = useId().replace(/:/g, '');
  const [tab, setTab] = useState('forecast');
  const [downloading, setDownloading] = useState(false);
  const products = useFetch(() => client.get('/products', { params: { limit: 500 } }), []);
  const productsById = Object.fromEntries((products.data || []).map((p) => [p.id, p]));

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
          <Download size={16} aria-hidden="true" />Stock report (CSV)
        </Button>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Report views" idBase={tabsId} />

      <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-tab-${tab}`}>
        {tab === 'forecast' && <ForecastTab products={products.data || []} />}
        {tab === 'reorder' && <ReorderTab productsById={productsById} />}
        {tab === 'monthly' && <MonthlyTab productsById={productsById} />}
        {tab === 'slow' && <SlowTab productsById={productsById} />}
      </div>
    </>
  );
}
