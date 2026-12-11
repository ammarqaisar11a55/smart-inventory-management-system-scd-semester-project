/*
 * components/Sidebar.jsx - Main navigation. NavLink marks the current page
 * with the "active" class and aria-current="page".
 */
import {
  ArrowLeftRight, Boxes, ChartColumn, LayoutDashboard, Package, Tags, Truck,
} from 'lucide-react';
import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/stock', label: 'Stock movements', icon: ArrowLeftRight },
  { to: '/reports', label: 'Reports and forecast', icon: ChartColumn },
];

export default function Sidebar({ open, onClose }) {
  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <button type="button" className="sidebar-scrim" aria-label="Close menu" onClick={onClose} />}
      <aside className="sidebar" data-open={open} aria-label="Main navigation" id="sidebar">
        <div className="brand">
          <span className="brand-mark"><Boxes size={22} aria-hidden="true" /></span>
          <span>
            <span className="brand-name">Smart Inventory</span><br />
            <span className="brand-sub">Stock, sales and forecasts</span>
          </span>
        </div>
        <nav className="nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="nav-footer">FastAPI, MySQL and scikit-learn</p>
      </aside>
    </>
  );
}
