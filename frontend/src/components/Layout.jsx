/*
 * components/Layout.jsx - The app shell: sidebar + top bar + page content.
 * Pages render inside <Outlet />. On phones the sidebar slides in from the
 * left; on desktop (64em and up) it is always visible.
 */
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import Navbar from './Navbar.jsx';
import Sidebar from './Sidebar.jsx';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setMenuOpen(false); }, [location.pathname]); // close menu after navigating

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to main content</a>
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="main-area">
        <Navbar onMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
        <main id="main" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
