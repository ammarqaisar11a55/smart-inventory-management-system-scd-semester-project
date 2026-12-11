/*
 * pages/Products.jsx - Product list with Add / Edit (modal) / Delete (confirm)
 * and a filter bar wired to GET /products/search.
 *
 * All filters are combinable: text search, category, supplier, price range,
 * low stock only, and sorting.
 */
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import client, { errorMessage, fieldErrors } from '../api/client.js';
import { notifyInventoryChanged } from '../components/AlertBadge.jsx';
import Button from '../components/Button.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import FilterBar from '../components/FilterBar.jsx';
import Listbox from '../components/Listbox.jsx';
import Modal from '../components/Modal.jsx';
import StockBadge from '../components/StockBadge.jsx';
import { useToast } from '../components/Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatNumber, formatPKR } from '../utils/format.js';

const EMPTY_FILTERS = {
  q: '', category_id: '', supplier_id: '', min_price: '', max_price: '', low_stock: false,
  sort_by: 'name', order: 'asc',
};
const SORT_OPTIONS = [
  { value: 'name:asc', label: 'Name, A to Z' },
  { value: 'name:desc', label: 'Name, Z to A' },
  { value: 'price:asc', label: 'Price, low to high' },
  { value: 'price:desc', label: 'Price, high to low' },
  { value: 'quantity:asc', label: 'Quantity, low to high' },
  { value: 'quantity:desc', label: 'Quantity, high to low' },
];
const EMPTY_FORM = {
  sku: '', name: '', category_id: '', supplier_id: '', cost_price: '', sale_price: '', quantity: '0', reorder_level: '10',
};

/** Only send filters that have a value, so the URL stays clean. */
function toParams(filters, q) {
  const params = { sort_by: filters.sort_by, order: filters.order, limit: 500 };
  if (q) params.q = q;
  ['category_id', 'supplier_id', 'min_price', 'max_price'].forEach((key) => {
    if (filters[key] !== '') params[key] = filters[key];
  });
  if (filters.low_stock) params.low_stock = true;
  return params;
}

/** Simple checks in the browser before the API validates again. */
function validate(form) {
  const errors = {};
  if (form.sku.trim().length < 2) errors.sku = 'Enter a SKU of at least 2 characters.';
  if (form.name.trim().length < 2) errors.name = 'Enter a product name.';
  if (!form.category_id) errors.category_id = 'Choose a category.';
  if (!form.supplier_id) errors.supplier_id = 'Choose a supplier.';
  ['cost_price', 'sale_price', 'quantity', 'reorder_level'].forEach((key) => {
    if (form[key] === '' || Number(form[key]) < 0) errors[key] = 'Enter a number of 0 or more.';
  });
  return errors;
}

function ProductForm({ initial, categories, suppliers, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(initial.id);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    const body = {
      sku: form.sku.trim(), name: form.name.trim(),
      category_id: Number(form.category_id), supplier_id: Number(form.supplier_id),
      cost_price: Number(form.cost_price), sale_price: Number(form.sale_price),
      quantity: Number(form.quantity), reorder_level: Number(form.reorder_level),
    };
    setSaving(true);
    try {
      if (isEdit) await client.put(`/products/${initial.id}`, body);
      else await client.post('/products', body);
      toast.success(`${body.name} was ${isEdit ? 'updated' : 'added'}.`);
      notifyInventoryChanged();
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const categoryOptions = categories.map((c) => ({ value: String(c.id), label: c.name }));
  const supplierOptions = suppliers.map((s) => ({ value: String(s.id), label: s.name }));

  return (
    <form onSubmit={handleSubmit} noValidate className="stack">
      {formError && <div className="form-error" role="alert">{formError}</div>}
      <div className="form-grid two">
        <Field label="SKU" required value={form.sku} onChange={set('sku')} error={errors.sku}
          hint="Unique code, for example BEV-006" data-autofocus />
        <Field label="Product name" required value={form.name} onChange={set('name')} error={errors.name} />
        <Listbox label="Category" required value={form.category_id} onChange={set('category_id')}
          options={categoryOptions} placeholder="Choose a category" error={errors.category_id} />
        <Listbox label="Supplier" required value={form.supplier_id} onChange={set('supplier_id')}
          options={supplierOptions} placeholder="Choose a supplier" error={errors.supplier_id} />
        <Field label="Cost price (PKR)" type="number" min="0" step="0.01" inputMode="decimal" required
          value={form.cost_price} onChange={set('cost_price')} error={errors.cost_price} />
        <Field label="Sale price (PKR)" type="number" min="0" step="0.01" inputMode="decimal" required
          value={form.sale_price} onChange={set('sale_price')} error={errors.sale_price} />
        <Field label="Quantity in stock" type="number" min="0" step="1" inputMode="numeric" required
          value={form.quantity} onChange={set('quantity')} error={errors.quantity}
          hint={isEdit ? 'For deliveries and sales, use Stock movements instead' : undefined} />
        <Field label="Reorder level" type="number" min="0" step="1" inputMode="numeric" required
          value={form.reorder_level} onChange={set('reorder_level')} error={errors.reorder_level}
          hint="An alert is raised at or below this quantity" />
      </div>
      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>{isEdit ? 'Save changes' : 'Add product'}</Button>
      </div>
    </form>
  );
}

export default function Products() {
  usePageTitle('Products');
  const toast = useToast();
  const [searchParams] = useSearchParams();
  // Links from the dashboard and sidebar can pre-set filters (?low_stock=true, ?category_id=2).
  const [filters, setFilters] = useState({
    ...EMPTY_FILTERS,
    low_stock: searchParams.get('low_stock') === 'true',
    category_id: searchParams.get('category_id') || '',
  });
  useEffect(() => {
    setFilters((f) => ({ ...f, category_id: searchParams.get('category_id') || f.category_id }));
  }, [searchParams]);
  const [debouncedQ, setDebouncedQ] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, product = edit
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Wait 300 ms after typing stops before searching, instead of on every key press.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(filters.q.trim()), 300);
    return () => clearTimeout(timer);
  }, [filters.q]);

  const params = useMemo(() => toParams(filters, debouncedQ), [filters, debouncedQ]);
  const products = useFetch(() => client.get('/products/search', { params }), [JSON.stringify(params)]);
  const categories = useFetch(() => client.get('/categories'), []);
  const suppliers = useFetch(() => client.get('/suppliers'), []);

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  async function confirmDelete() {
    setDeleteBusy(true);
    try {
      await client.delete(`/products/${deleting.id}`);
      toast.success(`${deleting.name} was deleted.`);
      setDeleting(null);
      products.reload();
      notifyInventoryChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleteBusy(false);
    }
  }

  const columns = [
    { key: 'sku', header: 'SKU', render: (p) => <span className="mono">{p.sku}</span> },
    { key: 'name', header: 'Product' },
    {
      key: 'category_name', header: 'Category and supplier', render: (p) => (
        <>{p.category_name}<br /><span className="small muted">{p.supplier_name}</span></>
      ),
    },
    { key: 'sale_price', header: 'Sale price', align: 'right', render: (p) => formatPKR(p.sale_price) },
    { key: 'quantity', header: 'Quantity', align: 'right', render: (p) => formatNumber(p.quantity) },
    { key: 'status', header: 'Status', render: (p) => <StockBadge product={p} /> },
    {
      key: 'actions', header: <span className="visually-hidden">Actions</span>, render: (p) => (
        <div className="actions">
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} title="Edit">
            <Pencil size={16} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-danger-ghost btn-sm btn-icon" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`} title="Delete">
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const categoryOptions = [{ value: '', label: 'All categories' },
    ...(categories.data || []).map((c) => ({ value: String(c.id), label: c.name }))];
  const supplierOptions = [{ value: '', label: 'All suppliers' },
    ...(suppliers.data || []).map((s) => ({ value: String(s.id), label: s.name }))];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p>{products.data ? `${products.data.total} product(s) match the current filters.` : 'Loading products.'}</p>
        </div>
        <Button onClick={() => setEditing({ ...EMPTY_FORM })}><Plus size={18} aria-hidden="true" />Add product</Button>
      </div>

      <FilterBar onClear={hasFilters ? () => setFilters(EMPTY_FILTERS) : undefined} label="Product filters">
        <div className="field grow">
          <label className="field-label" htmlFor="product-search">Search</label>
          <div className="input-icon">
            <Search size={16} aria-hidden="true" />
            <input id="product-search" className="input" type="search" placeholder="Name or SKU"
              value={filters.q} onChange={set('q')} />
          </div>
        </div>
        <Listbox label="Category" value={filters.category_id} onChange={set('category_id')} options={categoryOptions} />
        <Listbox label="Supplier" value={filters.supplier_id} onChange={set('supplier_id')} options={supplierOptions} />
        <Field label="Min price" type="number" min="0" inputMode="decimal" value={filters.min_price} onChange={set('min_price')} />
        <Field label="Max price" type="number" min="0" inputMode="decimal" value={filters.max_price} onChange={set('max_price')} />
        <Listbox label="Sort by" value={`${filters.sort_by}:${filters.order}`} options={SORT_OPTIONS}
          onChange={(v) => { const [sortBy, order] = v.split(':'); setFilters((f) => ({ ...f, sort_by: sortBy, order })); }} />
        <label className="check">
          <input type="checkbox" checked={filters.low_stock}
            onChange={(e) => setFilters((f) => ({ ...f, low_stock: e.target.checked }))} />
          Low stock only
        </label>
      </FilterBar>

      <DataTable
        caption="Products" columns={columns} rows={products.data?.items}
        loading={products.loading} error={products.error} onRetry={products.reload}
        emptyTitle={hasFilters ? 'No products match these filters' : 'No products yet'}
        emptyMessage={hasFilters ? 'Try a different search or clear the filters.' : 'Add your first product to start tracking stock.'}
      />

      <Modal open={Boolean(editing)} title={editing?.id ? `Edit ${editing.name}` : 'Add product'}
        description="Fields marked with * are required." onClose={() => setEditing(null)}>
        {editing && (
          <ProductForm
            initial={editing.id ? {
              ...editing, category_id: String(editing.category_id), supplier_id: String(editing.supplier_id),
              cost_price: String(editing.cost_price), sale_price: String(editing.sale_price),
              quantity: String(editing.quantity), reorder_level: String(editing.reorder_level),
            } : editing}
            categories={categories.data || []} suppliers={suppliers.data || []}
            onCancel={() => setEditing(null)}
            onSaved={() => { setEditing(null); products.reload(); }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)} title={`Delete ${deleting?.name}?`} loading={deleteBusy}
        message="This also deletes its stock movement history and alerts. This cannot be undone."
        confirmLabel="Delete product" onConfirm={confirmDelete} onCancel={() => setDeleting(null)}
      />
    </>
  );
}
