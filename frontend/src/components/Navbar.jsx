/*
 * components/Navbar.jsx - Top bar: menu button (phones), page title,
 * unread-alert badge, light/dark theme switch, user name and logout.
 */
import { LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext.jsx';
import AlertBadge from './AlertBadge.jsx';
import { NAV_ITEMS } from './Sidebar.jsx';

export default function Navbar({ onMenu, menuOpen }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');

  const title = NAV_ITEMS.find((item) => item.to === location.pathname)?.label || 'Smart Inventory';

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    setTheme(next);
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="topbar">
      <button type="button" className="btn btn-ghost btn-icon menu-button" onClick={onMenu}
        aria-label="Open menu" aria-expanded={menuOpen} aria-controls="sidebar">
        <Menu size={20} aria-hidden="true" />
      </button>
      <span className="topbar-title">{title}</span>
      <AlertBadge />
      <button type="button" className="btn btn-ghost btn-icon" onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
      </button>
      <div className="topbar-user">
        <div>{user?.name}</div>
        <div className="small">{user?.role === 'admin' ? 'Administrator' : 'Staff'}</div>
      </div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
        <LogOut size={16} aria-hidden="true" />
        Log out
      </button>
    </header>
  );
}
