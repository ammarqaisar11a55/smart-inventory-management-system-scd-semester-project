/*
 * components/Navbar.jsx - Phone and tablet header (hidden on desktop, where
 * the sidebar is always visible): menu button, "Smart Inventory / Page"
 * and the unread-alert bell.
 */
import { Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';

import AlertBadge from './AlertBadge.jsx';
import { NAV_ITEMS } from './Sidebar.jsx';

export default function Navbar({ onMenu, menuOpen }) {
  const location = useLocation();
  const title = NAV_ITEMS.find((item) => item.to === location.pathname)?.label || 'Dashboard';
  return (
    <header className="topbar">
      <button type="button" className="btn btn-ghost btn-icon" onClick={onMenu}
        aria-label="Open menu" aria-expanded={menuOpen} aria-controls="sidebar">
        <Menu size={18} aria-hidden="true" />
      </button>
      <span className="topbar-title"><strong>Smart Inventory</strong> <span>/ {title}</span></span>
      <AlertBadge />
    </header>
  );
}
