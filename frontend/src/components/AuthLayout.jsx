/*
 * components/AuthLayout.jsx - Shared frame for the log-in and sign-up pages.
 *
 * Left: a narrow form column (brand, heading, the page's form, a footer link).
 * Right (desktop only): a sunken product panel with a real screenshot that
 * bleeds off the edge and three concrete promises. On phones only the form
 * shows, so nothing competes with it.
 */
import { BellRing, Boxes, LineChart, ScanBarcode } from 'lucide-react';
import { Link } from 'react-router-dom';

const PROMISES = [
  { icon: ScanBarcode, text: 'Sell at the counter and update stock in the same step' },
  { icon: BellRing, text: 'Get warned the moment a product reaches its reorder level' },
  { icon: LineChart, text: 'See next month’s demand and what to reorder' },
];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <main className="auth-main" id="main" tabIndex={-1}>
        <div className="auth-column">
          <Link to="/welcome" className="lp-brand auth-brand" aria-label="Smart Inventory home">
            <span className="brand-mark"><Boxes size={16} aria-hidden="true" /></span>
            <span className="brand-name">Smart Inventory</span>
          </Link>
          <div className="auth-heading">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </main>
      <aside className="auth-aside" aria-label="About Smart Inventory">
        <div className="auth-aside-copy">
          <p className="auth-statement">One place for your stock, your sales and your next order.</p>
          <ul className="auth-promises">
            {PROMISES.map(({ icon: Icon, text }) => (
              <li key={text}><span className="auth-promise-icon"><Icon size={16} aria-hidden="true" /></span>{text}</li>
            ))}
          </ul>
        </div>
        <div className="auth-shot" aria-hidden="true">
          <img className="only-light" src="/landing/dashboard-light.png" alt="" width="1360" height="850" />
          <img className="only-dark" src="/landing/dashboard-dark.png" alt="" width="1360" height="850" />
        </div>
      </aside>
    </div>
  );
}
