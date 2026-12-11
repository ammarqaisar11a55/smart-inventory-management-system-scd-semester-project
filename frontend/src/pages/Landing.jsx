/*
 * pages/Landing.jsx - Public landing page (/welcome).
 *
 * Section sequence (varied on purpose, see the design brief in the report):
 *   1. asymmetric hero: headline left, real product screenshot right with
 *      two overlapping live cards (stock value odometer, a low-stock alert)
 *   2. problem: a ruled list, not cards
 *   3. features: a bento grid where the point of sale tile leads
 *   4. how it works: numbered steps on one rule line
 *   5. proof band: measured numbers on an inverted band
 *   6. closing call to action, then the footer
 * Uses only the shared design tokens, so it follows light and dark theme.
 */
import {
  ArrowRight, BellRing, Boxes, ChartColumn, LineChart, LockKeyhole, Moon, PackageSearch, ScanBarcode, Sun,
  TrendingDown, TriangleAlert, Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import client, { API_URL } from '../api/client.js';
import { Odometer } from '../components/Animated.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import useTheme from '../hooks/useTheme.js';
import { formatPKR } from '../utils/format.js';

const PROBLEMS = [
  { icon: TrendingDown, title: 'Stock-outs', text: 'Sugar, oil and water run out without warning, and every empty shelf is a lost sale.' },
  { icon: Wallet, title: 'Overstocking', text: 'Slow sellers sit for months while the money paid for them cannot buy what actually sells.' },
  { icon: PackageSearch, title: 'No insight', text: 'Nobody can say what the stock is worth, what sold best, or how much to reorder.' },
];

const STEPS = [
  { title: 'Create your shop', text: 'Sign up with your name and shop name. Your inventory is private to your account.' },
  { title: 'Add your products', text: 'Categories, suppliers, cost and sale price, and a reorder level for each item.' },
  { title: 'Sell and receive', text: 'Ring up sales at the counter and record deliveries. Every change is logged.' },
  { title: 'Get warned', text: 'A product at or below its reorder level raises an alert on the dashboard.' },
  { title: 'Reorder with the forecast', text: 'Next month’s demand per product turns into a suggested order and its cost.' },
];

/** Shows the light or dark screenshot to match the current theme. */
function ThemedShot({ name, alt, className }) {
  return (
    <>
      <img className={`${className} only-light`} src={`/landing/${name}-light.png`} alt={alt} width="1360" height="850" loading="lazy" />
      <img className={`${className} only-dark`} src={`/landing/${name}-dark.png`} alt={alt} width="1360" height="850" loading="lazy" />
    </>
  );
}

export default function Landing() {
  usePageTitle('Stock, sales and forecasts for small shops');
  const { isAuthenticated } = useAuth();
  const { theme, toggle } = useTheme();
  const [summary, setSummary] = useState(null);
  const [low, setLow] = useState([]);
  const [moves, setMoves] = useState([]);

  // Live figures from the demo shop (the one public, read-only endpoint); the page still works without them.
  useEffect(() => {
    client.get('/public/demo-overview').then(({ data }) => {
      setSummary(data.summary);
      setLow(data.low_stock);
      setMoves(data.recent_movements);
    }).catch(() => {});
  }, []);
  const lowest = low[0];

  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <div className="landing">
      <a className="skip-link" href="#landing-main">Skip to main content</a>

      <header className="lp-header">
        <div className="lp-wrap lp-header-row">
          <Link to="/welcome" className="lp-brand" aria-label="Smart Inventory home">
            <span className="brand-mark"><Boxes size={16} aria-hidden="true" /></span>
            <span className="brand-name">Smart Inventory</span>
          </Link>
          <nav className="lp-nav" aria-label="Page sections">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
          </nav>
          <div className="row lp-header-actions">
            <button type="button" className="btn btn-ghost btn-icon" onClick={toggle}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
            <Link className="btn btn-ghost lp-login-link" to="/login">Log in</Link>
            <Link className="btn btn-primary" to="/signup">Sign up</Link>
          </div>
        </div>
      </header>

      <main id="landing-main" tabIndex={-1}>
        {/* 1. Hero: asymmetric split with offset cards */}
        <section className="lp-hero lp-wrap" aria-labelledby="lp-title">
          <div className="lp-hero-copy">
            <h1 id="lp-title">Know what to reorder before the shelf is empty.</h1>
            <p className="lp-lead">
              Smart Inventory keeps every product, sale and delivery of your shop in one place, warns you
              the moment stock runs low, and forecasts next month&apos;s demand so you order the right amount.
            </p>
            <div className="row lp-cta">
              <Link className="btn btn-primary btn-lg" to="/signup">
                Create your shop<ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="btn btn-secondary btn-lg" to="/login">Try the demo shop</Link>
            </div>
            <p className="lp-fine">Each account gets its own private inventory. Demo login: admin@inventory.com / admin123</p>
          </div>

          <div className="lp-hero-visual">
            <div className="lp-frame">
              <ThemedShot name="dashboard" className="lp-shot"
                alt="The Smart Inventory dashboard: total stock value, 30-day sales chart and stock value by category" />
            </div>
            {summary && (
              <div className="lp-float lp-float-value" aria-label={`Live demo shop: ${formatPKR(summary.total_stock_value)} of stock across ${summary.total_products} products`}>
                <span className="hero-label">Stock value, live</span>
                <span className="lp-float-figure" aria-hidden="true"><Odometer value={Math.round(summary.total_stock_value)} format={formatPKR} /></span>
                <span className="small muted" aria-hidden="true">{summary.total_products} products, {summary.total_stock_units.toLocaleString('en-PK')} units</span>
              </div>
            )}
            {lowest && (
              <div className="lp-float lp-float-alert">
                <span className="lp-alert-icon"><TriangleAlert size={16} aria-hidden="true" /></span>
                <span>
                  <strong>{lowest.name} {lowest.quantity === 0 ? 'is out of stock' : 'is low'}</strong>
                  <span className="small muted">{lowest.quantity} left, reorder at {lowest.reorder_level}</span>
                </span>
              </div>
            )}
          </div>
        </section>

        {/* 2. Problem: ruled list */}
        <section className="lp-section lp-wrap lp-problem" aria-labelledby="lp-problem-title">
          <h2 id="lp-problem-title" className="lp-h2">A paper register records the past. It cannot warn you.</h2>
          <ul className="lp-ruled">
            {PROBLEMS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={20} aria-hidden="true" />
                <strong>{title}</strong>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Features: bento, the point of sale leads */}
        <section id="features" className="lp-section lp-wrap" aria-labelledby="lp-features-title">
          <h2 id="lp-features-title" className="lp-h2">Everything the counter and the back office need.</h2>
          <div className="lp-bento">
            <article className="lp-tile lp-tile-lead">
              <div className="lp-tile-copy">
                <ScanBarcode size={20} aria-hidden="true" />
                <h3>Sell at the counter</h3>
                <p>Search or scan a SKU, build the cart and charge cash or card. The whole cart is sold in one
                  transaction: if one item is short, nothing is sold and the stock stays correct.</p>
              </div>
              <div className="lp-tile-shot">
                <ThemedShot name="pos" className="lp-shot"
                  alt="The point of sale screen with three products in the cart and the change calculated" />
              </div>
            </article>
            <article className="lp-tile">
              <BellRing size={20} aria-hidden="true" />
              <h3>Low-stock alerts</h3>
              <p>When a product reaches its reorder level an alert appears once, and it closes by itself when the
                delivery arrives.</p>
              {low.length > 0 && (
                <ul className="lp-live" aria-label="Products low on stock in the demo shop right now">
                  {low.map((p) => (
                    <li key={p.id}>
                      <TriangleAlert size={14} aria-hidden="true" className={p.quantity === 0 ? 'danger' : 'warn'} />
                      <span>{p.name}</span>
                      <span className="num muted">{p.quantity} / {p.reorder_level}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="lp-tile">
              <LockKeyhole size={20} aria-hidden="true" />
              <h3>Every movement recorded</h3>
              <p>Deliveries and sales are logged with who and when. Overselling is refused inside a locked
                database transaction.</p>
              {moves.length > 0 && (
                <ul className="lp-live" aria-label="Latest stock movements in the demo shop">
                  {moves.map((m) => (
                    <li key={m.id}>
                      <span className={m.movement_type === 'IN' ? 'badge badge-success' : 'badge badge-neutral'}>
                        {m.movement_type === 'IN' ? 'In' : 'Out'}
                      </span>
                      <span>{m.product_name}</span>
                      <span className="num muted">{m.movement_type === 'IN' ? '+' : '\u2212'}{m.quantity}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="lp-tile lp-tile-wide">
              <div>
                <LineChart size={20} aria-hidden="true" />
                <h3>Forecast next month, per product</h3>
                <p>A Linear Regression model learns from twelve months of sales and suggests how much to order:
                  next month&apos;s demand plus the reorder level, minus what is on the shelf.</p>
              </div>
              <dl className="lp-mini-stats">
                <div><dt>Fit on unseen months</dt><dd>R&sup2; 0.985</dd></div>
                <div><dt>Average error</dt><dd>16 units</dd></div>
              </dl>
            </article>
            <article className="lp-tile">
              <ChartColumn size={20} aria-hidden="true" />
              <h3>Reports in one click</h3>
              <p>Stock value by category, best sellers, slow movers, a monthly sales report and a CSV that opens in Excel.</p>
            </article>
          </div>
        </section>

        {/* 4. How it works: steps on a rule line */}
        <section id="how" className="lp-section lp-wrap" aria-labelledby="lp-how-title">
          <h2 id="lp-how-title" className="lp-h2">From the first product to the first reorder.</h2>
          <ol className="lp-steps">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="lp-step-num" aria-hidden="true">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 5. Proof band: measured numbers */}
        <section className="lp-band" aria-labelledby="lp-proof-title">
          <div className="lp-wrap">
            <h2 id="lp-proof-title" className="visually-hidden">Measured quality</h2>
            <dl className="lp-proof">
              <div><dt>Demand model fit (R&sup2;) on months it never saw</dt><dd>0.985</dd></div>
              <div><dt>Documented API endpoints</dt><dd>37</dd></div>
              <div><dt>Automated tests on a real MySQL database</dt><dd>19</dd></div>
              <div><dt>Accessibility violations (axe, WCAG 2.2 AA)</dt><dd>0</dd></div>
            </dl>
          </div>
        </section>

        {/* 6. Closing call to action */}
        <section className="lp-section lp-wrap" aria-labelledby="lp-close-title">
          <div className="lp-close">
            <div>
              <h2 id="lp-close-title" className="lp-h2">Set up your shop today.</h2>
              <p className="muted">Create an account for your own inventory, or log in to the demo shop to try everything on real data.</p>
            </div>
            <div className="row">
              <Link className="btn btn-primary btn-lg" to="/signup">Create your shop<ArrowRight size={18} aria-hidden="true" /></Link>
              <Link className="btn btn-secondary btn-lg" to="/login">Log in</Link>
              <a className="btn btn-ghost btn-lg" href={`${API_URL}/docs`}>Read the API docs</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-row">
          <span className="lp-brand">
            <span className="brand-mark"><Boxes size={14} aria-hidden="true" /></span>
            <span>Smart Inventory Management System</span>
          </span>
          <span className="small muted">
            Software Construction and Development, Fall&apos;26. Muhammad Ammar Qaisar, The University of Lahore.
          </span>
        </div>
      </footer>
    </div>
  );
}
