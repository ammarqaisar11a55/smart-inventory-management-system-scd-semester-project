/*
 * pages/Stock.jsx - Record stock in (delivery) / stock out (sale) and browse
 * the movement history with filters (product, type, date range).
 *
 * A stock-out larger than the available quantity is refused by the API
 * (400); the form shows that message and warns before you even submit.
 */
import { ArrowDownToLine, ArrowUpFromLine, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import client, { errorMessage } from '../api/client.js';
import { notifyInventoryChanged } from '../components/AlertBadge.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import FilterBar from '../components/FilterBar.jsx';
import Listbox from '../components/Listbox.jsx';
import { useToast } from '../components/Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatDateTime, formatNumber } from '../utils/format.js';

const EMPTY_HISTORY_FILTERS = { product_id: '', type: '', from: '', to: '' };
const TYPE_OPTIONS = [
  { value: '', label: 'All movements' },
  { value: 'IN', label: 'Stock in' },
  { value: 'OUT', label: 'Stock out' },
];

function MovementForm({ products, onDone }) {
  const toast = useToast();
  // The dashboard's reorder watch links here as /stock?product=3&type=IN.
  const [searchParams] = useSearchParams();
  const [type, setType] = useState(searchParams.get('type') === 'OUT' ? 'OUT' : 'IN');
  const [productId, setProductId] = useState(searchParams.get('product') || '');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const product = products.find((p) => String(p.id) === String(productId));
  const qty = Number(quantity) || 0;
  const after = product ? product.quantity + (type === 'IN' ? qty : -qty) : null;
  const notEnough = type === 'OUT' && product && qty > product.quantity;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!product) { setError('Choose a product.'); return; }
    if (!Number.isInteger(qty) || qty <= 0) { setError('Quantity must be a whole number greater than 0.'); return; }
    setSaving(true);
    try {
      const { data } = await client.post(type === 'IN' ? '/stock/in' : '/stock/out', {
        product_id: product.id, quantity: qty, note: note.trim() || null,
      });
      toast.success(`${type === 'IN' ? 'Added' : 'Removed'} ${qty} unit(s) of ${product.name}. Now ${data.product.quantity} in stock.`);
      if (data.alert_created) toast.error(`${product.name} is now at or below its reorder level.`, 'Low-stock alert created');
      setQuantity('');
      setNote('');
      notifyInventoryChanged();
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      toast.error(errorMessage(err), 'Stock not updated');
    } finally {
      setSaving(false);
    }
  }

  const productOptions = products.map((p) => ({ value: String(p.id), label: `${p.sku}  ${p.name}` }));

  return (
    <section className="card" aria-labelledby="movement-title">
      <div className="card-header">
        <div>
          <h2 id="movement-title">Record a movement</h2>
          <p>Deliveries add stock, sales remove it.</p>
        </div>
      </div>
      <form className="stack" onSubmit={handleSubmit} noValidate>
        <div className="segmented" role="group" aria-label="Movement type">
          <button type="button" aria-pressed={type === 'IN'} onClick={() => setType('IN')}>
            <ArrowDownToLine size={16} aria-hidden="true" /> Stock in
          </button>
          <button type="button" aria-pressed={type === 'OUT'} onClick={() => setType('OUT')}>
            <ArrowUpFromLine size={16} aria-hidden="true" /> Stock out
          </button>
        </div>
        <Listbox label="Product" required value={productId} onChange={setProductId} options={productOptions}
          placeholder="Choose a product" hint="Type the first letters of the SKU to jump" />
        <Field label="Quantity" type="number" min="1" step="1" inputMode="numeric" required
          value={quantity} onChange={(e) => setQuantity(e.target.value)}
          error={notEnough ? `Only ${product.quantity} in stock.` : undefined} />
        <Field label="Note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255}
          placeholder={type === 'IN' ? 'Delivery from supplier' : 'Counter sale'} />
        {product && (
          <div className="stock-preview" aria-live="polite">
            <span>Current: <strong className="num">{formatNumber(product.quantity)}</strong></span>
            <span>After: <strong className="num">{formatNumber(after)}</strong></span>
            <span>Reorder level: <strong className="num">{product.reorder_level}</strong></span>
            {after !== null && after >= 0 && after <= product.reorder_level && (
              <span className="badge badge-warning"><TriangleAlert size={14} aria-hidden="true" />Will be low on stock</span>
            )}
          </div>
        )}
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="form-actions">
          <Button type="submit" loading={saving} disabled={notEnough}>
            {type === 'IN' ? 'Add stock' : 'Remove stock'}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default function Stock() {
  usePageTitle('Stock movements');
  const [filters, setFilters] = useState(EMPTY_HISTORY_FILTERS);
  const products = useFetch(() => client.get('/products', { params: { limit: 500 } }), []);

  const params = useMemo(
    () => Object.fromEntries(Object.entries({ ...filters, limit: 1000 }).filter(([, v]) => v !== '')),
    [filters],
  );
  const history = useFetch(() => client.get('/stock/movements', { params }), [JSON.stringify(params)]);
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));

  const productOptions = [{ value: '', label: 'All products' },
    ...(products.data || []).map((p) => ({ value: String(p.id), label: `${p.sku}  ${p.name}` }))];

  const columns = [
    { key: 'created_at', header: 'Date', render: (m) => <span className="nowrap">{formatDateTime(m.created_at)}</span> },
    { key: 'product_name', header: 'Product' },
    {
      key: 'movement_type', header: 'Type', render: (m) => (m.movement_type === 'IN'
        ? <span className="badge badge-success"><ArrowDownToLine size={14} aria-hidden="true" />In</span>
        : <span className="badge badge-neutral"><ArrowUpFromLine size={14} aria-hidden="true" />Out</span>),
    },
    { key: 'quantity', header: 'Quantity', align: 'right', render: (m) => formatNumber(m.quantity) },
    { key: 'note', header: 'Note', render: (m) => m.note || <span className="muted">None</span> },
    { key: 'user_name', header: 'By' },
  ];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Stock movements</h1>
          <p>Every delivery and sale is recorded, so stock levels can always be explained.</p>
        </div>
      </div>
      <div className="two-col">
        <MovementForm products={products.data || []} onDone={() => { products.reload(); history.reload(); }} />
        <div className="stack">
          <FilterBar onClear={JSON.stringify(filters) !== JSON.stringify(EMPTY_HISTORY_FILTERS)
            ? () => setFilters(EMPTY_HISTORY_FILTERS) : undefined} label="History filters">
            <Listbox label="Product" value={filters.product_id} onChange={set('product_id')} options={productOptions} />
            <Listbox label="Type" value={filters.type} onChange={set('type')} options={TYPE_OPTIONS} />
            <Field label="From" type="date" value={filters.from} onChange={set('from')} />
            <Field label="To" type="date" value={filters.to} onChange={set('to')} />
          </FilterBar>
          <DataTable caption="Stock movement history" columns={columns} rows={history.data}
            loading={history.loading} error={history.error} onRetry={history.reload}
            emptyTitle="No movements found" emptyMessage="Change the filters or record a movement." />
        </div>
      </div>
    </>
  );
}
