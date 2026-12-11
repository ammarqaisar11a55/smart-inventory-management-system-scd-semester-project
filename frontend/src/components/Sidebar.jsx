/*
 * components/Sidebar.jsx - Main navigation rail (styled after the Money
 * component's sidebar).
 *
 * - The active page gets a background pill that slides between items
 *   (motion "layoutId"); NavLink also sets aria-current="page".
 * - Dashboard shows the unread low-stock alert count.
 * - The user card at the bottom holds the theme switch and Log out.
 */
import {
  ArrowLeftRight, Boxes, ChartColumn, LayoutDashboard, LogOut, Moon, Package, ScanBarcode, Sun, Tags, Truck,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext.jsx';
import useTheme from '../hooks/useTheme.js';
import useUnreadAlerts from '../hooks/useUnreadAlerts.js';
import { initials } from '../utils/categoryStyle.js';

export const NAV_ITEMS = [
  { to: '/pos', label: 'Point of sale', icon: ScanBarcode },
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/stock', label: 'Stock movements', icon: ArrowLeftRight },
  { to: '/reports', label: 'Reports and forecast', icon: ChartColumn },
];

const spring = { type: 'spring', stiffness: 520, damping: 46, mass: 1 };

export default function Sidebar({ open, onClose }) {
  const reduce = useReducedMotion();
  const alerts = useUnreadAlerts();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  // Escape closes the phone menu.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      {open && <button type="button" className="sidebar-scrim" aria-label="Close menu" onClick={onClose} />}
      <aside className="sidebar" data-open={open} aria-label="Main navigation" id="sidebar">
        <div className="brand">
          <span className="brand-mark"><Boxes size={16} aria-hidden="true" /></span>
          <span className="brand-name">Smart Inventory</span>
        </div>

        <nav className="nav" aria-label="Pages">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span className="nav-indicator" layoutId="nav-indicator"
                      transition={reduce ? { duration: 0 } : spring} />
                  )}
                  <Icon size={16} aria-hidden="true" />
                  <span className="nav-label">{label}</span>
                  {to === '/' && alerts > 0 && (
                    <span className="count-badge alert" aria-label={`${alerts} unread alerts`}>{alerts}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="user-card">
          <span className="avatar" aria-hidden="true">{initials(user?.name)}</span>
          <span className="user-meta">
            <span className="user-name">{user?.name}</span>
            <span className="user-role">{user?.shop_name || (user?.role === 'admin' ? 'Owner' : 'Staff')}</span>
          </span>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={toggle}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={handleLogout} aria-label="Log out" title="Log out">
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </aside>
    </>
  );
}
