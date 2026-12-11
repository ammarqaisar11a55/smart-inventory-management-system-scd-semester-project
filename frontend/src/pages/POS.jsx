/*
 * pages/POS.jsx - Point of sale (checkout counter).
 *
 * Left: search + category pills + product grid. Click a product (or type
 * its SKU and press Enter, which is how a barcode scanner behaves) to add
 * it to the cart. Right: the cart with quantity steppers, payment method,
 * cash received and change, and the Charge button.
 *
 * Charging calls POST /pos/checkout, which sells the whole cart in ONE
 * database transaction: if any line is short of stock, nothing is sold.
 * The receipt opens in a dialog and can be printed.
 */
import {
  Banknote, CreditCard, Minus, PackageX, Plus, Printer, ReceiptText, Search, ShoppingCart, Trash2, X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';

import client, { errorMessage } from '../api/client.js';
import { notifyInventoryChanged } from '../components/AlertBadge.jsx';
import { Tween } from '../components/Animated.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/StateMessage.jsx';
import { useToast } from '../components/Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatNumber, formatPKR, formatPKRExact } from '../utils/format.js';

const spring = { type: 'spring', stiffness: 520, damping: 46, mass: 1 };

/** Quick cash buttons: the exact total, then the next round notes above it. */
function cashSuggestions(total) {
  const steps = [500, 1000, 5000];
  const values = new Set([Math.ceil(total)]);
  steps.forEach((step) => values.add(Math.ceil(total / step) * step));
  return [...values].filter((v) => v > 0).sort((a, b) => a - b).slice(0, 4);
}

function Receipt({ receipt }) {
  return (
    <div className="receipt" id="receipt">
      <div className="receipt-head">
        <strong>Smart Inventory</strong>
        <span className="small muted">{receipt.receipt_no}</span>
        <span className="small muted">
          {new Date(receipt.created_at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}
          {' · '}Cashier: {receipt.cashier}
        </span>
      </div>
      <table className="receipt-lines">
        <caption className="visually-hidden">Items sold</caption>
        <thead>
          <tr><th scope="col">Item</th><th scope="col" className="align-right">Qty</th><th scope="col" className="align-right">Amount</th></tr>
        </thead>
        <tbody>
          {receipt.items.map((line) => (
            <tr key={line.product_id}>
              <td>{line.name}<br /><span className="small muted">{formatPKRExact(line.unit_price)} each</span></td>
              <td className="align-right num">{line.quantity}</td>
              <td className="align-right num">{formatPKRExact(line.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="receipt-totals">
        <div className="grand"><dt>Total</dt><dd className="num">{formatPKRExact(receipt.total)}</dd></div>
        <div><dt>Paid by</dt><dd>{receipt.payment_method === 'cash' ? 'Cash' : 'Card'}</dd></div>
        {receipt.payment_method === 'cash' && (
          <>
            <div><dt>Cash received</dt><dd className="num">{formatPKRExact(receipt.amount_tendered)}</dd></div>
            <div><dt>Change</dt><dd className="num">{formatPKRExact(receipt.change)}</dd></div>
          </>
        )}
      </dl>
      <p className="small muted receipt-thanks">{receipt.total_units} item(s). Thank you for shopping with us.</p>
    </div>
  );
}

export default function POS() {
  usePageTitle('Point of sale');
  const toast = useToast();
  const reduce = useReducedMotion();
  const searchRef = useRef(null);
  const products = useFetch(() => client.get('/products', { params: { limit: 500 } }), []);
  const categories = useFetch(() => client.get('/categories'), []);

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [cart, setCart] = useState([]); // [{ id, qty }]
  const [method, setMethod] = useState('cash');
  const [cash, setCash] = useState('');
  const [charging, setCharging] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const list = products.data || [];
  const byId = useMemo(() => Object.fromEntries(list.map((p) => [p.id, p])), [list]);
  const inCart = (id) => cart.find((line) => line.id === id)?.qty || 0;

  const q = query.trim().toLowerCase();
  const visible = list.filter((p) => (!categoryId || p.category_id === categoryId)
    && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)));

  const lines = cart.map((line) => ({ ...line, product: byId[line.id] })).filter((line) => line.product);
  const total = lines.reduce((sum, line) => sum + Number(line.product.sale_price) * line.qty, 0);
  const units = lines.reduce((sum, line) => sum + line.qty, 0);
  const cashValue = Number(cash) || 0;
  const change = cashValue - total;
  const canCharge = lines.length > 0 && !charging && (method === 'card' || cashValue >= total);

  function add(product, amount = 1) {
    const available = product.quantity - inCart(product.id);
    if (available <= 0) {
      toast.error(`No more ${product.name} in stock.`, 'Out of stock');
      return;
    }
    setCart((current) => (current.some((line) => line.id === product.id)
      ? current.map((line) => (line.id === product.id ? { ...line, qty: line.qty + Math.min(amount, available) } : line))
      : [...current, { id: product.id, qty: Math.min(amount, available) }]));
  }

  function setQty(id, qty) {
    const product = byId[id];
    const capped = Math.max(0, Math.min(qty, product?.quantity ?? 0));
    setCart((current) => (capped === 0
      ? current.filter((line) => line.id !== id)
      : current.map((line) => (line.id === id ? { ...line, qty: capped } : line))));
  }

  // Enter in the search box adds an exact SKU match, or the only match (barcode-scanner style).
  function onSearchKey(event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const exact = list.find((p) => p.sku.toLowerCase() === q);
    const target = exact || (visible.length === 1 ? visible[0] : null);
    if (target) {
      add(target);
      setQuery('');
    } else if (q) {
      toast.error(visible.length ? 'Several products match. Pick one from the list.' : `No product matches "${query}".`, 'Not added');
    }
  }

  function clearSale() {
    setCart([]);
    setCash('');
    setMethod('cash');
    searchRef.current?.focus();
  }

  async function charge() {
    setCharging(true);
    try {
      const { data } = await client.post('/pos/checkout', {
        items: lines.map((line) => ({ product_id: line.id, quantity: line.qty })),
        payment_method: method,
        amount_tendered: method === 'cash' ? cashValue : null,
      });
      setReceipt(data);
      toast.success(`Sale ${data.receipt_no} completed: ${formatPKR(data.total)}.`, 'Payment received');
      data.low_stock_alerts.forEach((name) => toast.error(`${name} is now at or below its reorder level.`, 'Low-stock alert'));
      notifyInventoryChanged();
      products.reload();
    } catch (err) {
      toast.error(errorMessage(err), 'Sale not completed');
      products.reload();
    } finally {
      setCharging(false);
    }
  }

  function newSale() {
    setReceipt(null);
    clearSale();
  }

  const pills = [{ id: null, name: 'All' }, ...(categories.data || [])];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Point of sale</h1>
          <p>Scan or search a product, add it to the sale, then charge the customer.</p>
        </div>
      </div>

      <div className="pos-layout">
        {/* ------------------------------------------------ product picker */}
        <section className="card pos-picker" aria-labelledby="pos-products-title">
          <h2 id="pos-products-title" className="visually-hidden">Products</h2>
          <div className="stack" style={{ gap: 'var(--space-3)' }}>
            <div className="input-icon">
              <Search size={16} aria-hidden="true" />
              <input ref={searchRef} className="input" type="search" autoFocus
                placeholder="Search by name, or type a SKU and press Enter"
                aria-label="Search products or enter a SKU" value={query}
                onChange={(e) => setQuery(e.target.value)} onKeyDown={onSearchKey} />
            </div>
            <div className="pill-group" role="group" aria-label="Category">
              {pills.map((c) => {
                const active = c.id === categoryId;
                return (
                  <button key={c.id ?? 'all'} type="button" className="pill" aria-pressed={active}
                    onClick={() => setCategoryId(c.id)}>
                    {active && <motion.span className="pill-indicator" layoutId="pos-category"
                      transition={reduce ? { duration: 0 } : spring} />}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {products.loading && !products.data && <LoadingRows rows={6} />}
          {products.error && <ErrorState message={products.error} onRetry={products.reload} />}
          {products.data && visible.length === 0 && (
            <EmptyState title="No products found" message="Try another name or SKU, or choose All." />
          )}
          {visible.length > 0 && (
            <ul className="pos-products">
              {visible.map((p) => {
                const left = p.quantity - inCart(p.id);
                const out = p.quantity === 0;
                const low = !out && p.quantity <= p.reorder_level;
                return (
                  <li key={p.id}>
                    <button type="button" className="pos-product" disabled={left <= 0} onClick={() => add(p)}
                      aria-label={`Add ${p.name}, ${formatPKR(p.sale_price)}, ${out ? 'out of stock' : `${left} available`}`}>
                      <span className="pos-product-top">
                        <span className="mono muted">{p.sku}</span>
                        {inCart(p.id) > 0 && <span className="count-badge">{inCart(p.id)}</span>}
                      </span>
                      <span className="pos-product-name">{p.name}</span>
                      <span className="pos-product-bottom">
                        <strong className="num">{formatPKR(p.sale_price)}</strong>
                        <span className={out ? 'stock-note danger' : low ? 'stock-note warn' : 'stock-note'}>
                          {out ? 'Out of stock' : `${formatNumber(p.quantity)} in stock`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ------------------------------------------------ cart */}
        <section className="card pos-cart" aria-labelledby="pos-cart-title">
          <div className="card-header" style={{ marginBottom: 'var(--space-3)' }}>
            <h2 id="pos-cart-title" className="row" style={{ gap: 'var(--space-2)' }}>
              <ShoppingCart size={16} aria-hidden="true" />Current sale
            </h2>
            {lines.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearSale}>
                <Trash2 size={14} aria-hidden="true" />Clear
              </button>
            )}
          </div>

          {lines.length === 0 ? (
            <div className="state">
              <span className="state-icon"><PackageX size={18} aria-hidden="true" /></span>
              <p className="state-title">The cart is empty</p>
              <p className="small">Select products on the left to add them.</p>
            </div>
          ) : (
            <ul className="cart-lines" aria-label="Items in this sale">
              {lines.map(({ id, qty, product }) => (
                <li key={id} className="cart-line">
                  <div className="cart-line-main">
                    <span className="cart-line-name">{product.name}</span>
                    <span className="small muted num">{formatPKR(product.sale_price)} each</span>
                  </div>
                  <div className="stepper" role="group" aria-label={`Quantity of ${product.name}`}>
                    <button type="button" onClick={() => setQty(id, qty - 1)} aria-label={`One less ${product.name}`}>
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <input type="number" min="1" max={product.quantity} value={qty} inputMode="numeric"
                      aria-label={`Quantity of ${product.name}`}
                      onChange={(e) => setQty(id, Math.floor(Number(e.target.value) || 0))} />
                    <button type="button" onClick={() => setQty(id, qty + 1)} disabled={qty >= product.quantity}
                      aria-label={`One more ${product.name}`}>
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <span className="cart-line-total num">{formatPKR(Number(product.sale_price) * qty)}</span>
                  <button type="button" className="btn btn-danger-ghost btn-sm btn-icon" onClick={() => setQty(id, 0)}
                    aria-label={`Remove ${product.name}`} title="Remove">
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="cart-summary">
            <div className="cart-total" aria-live="polite">
              <span className="muted">{units} item(s)</span>
              <span className="cart-total-value"><Tween value={total} format={formatPKR} /></span>
            </div>

            <div className="segmented pay-toggle" role="group" aria-label="Payment method">
              <button type="button" aria-pressed={method === 'cash'} onClick={() => setMethod('cash')}>
                <Banknote size={16} aria-hidden="true" />Cash
              </button>
              <button type="button" aria-pressed={method === 'card'} onClick={() => setMethod('card')}>
                <CreditCard size={16} aria-hidden="true" />Card
              </button>
            </div>

            {method === 'cash' && (
              <div className="stack" style={{ gap: 'var(--space-2)' }}>
                <div className="field">
                  <label className="field-label" htmlFor="cash-received">Cash received (PKR)</label>
                  <input id="cash-received" className="input" type="number" min="0" inputMode="decimal"
                    value={cash} onChange={(e) => setCash(e.target.value)}
                    aria-describedby="cash-change" disabled={lines.length === 0} />
                </div>
                {lines.length > 0 && (
                  <div className="cash-chips" role="group" aria-label="Quick cash amounts">
                    {cashSuggestions(total).map((amount) => (
                      <button key={amount} type="button" className="chip" onClick={() => setCash(String(amount))}>
                        {formatPKR(amount)}
                      </button>
                    ))}
                  </div>
                )}
                <p id="cash-change" className={change < 0 && cash ? 'cash-change short' : 'cash-change'}>
                  {!cash || lines.length === 0 ? 'Enter the cash the customer gives you.'
                    : change < 0 ? `${formatPKR(-change)} still to pay`
                      : <>Change to give: <strong className="num">{formatPKR(change)}</strong></>}
                </p>
              </div>
            )}

            <Button className="charge-btn" loading={charging} disabled={!canCharge} onClick={charge}>
              <ReceiptText size={18} aria-hidden="true" />
              {lines.length ? `Charge ${formatPKR(total)}` : 'Charge'}
            </Button>
          </div>
        </section>
      </div>

      <Modal open={Boolean(receipt)} title="Sale complete" description="The stock has been updated."
        onClose={newSale} size="small">
        {receipt && (
          <>
            <Receipt receipt={receipt} />
            <div className="form-actions">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" />Print receipt
              </Button>
              <Button onClick={newSale} data-autofocus>New sale</Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
