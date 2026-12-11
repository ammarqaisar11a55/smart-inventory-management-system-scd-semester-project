/*
 * components/AlertBadge.jsx - Bell icon with the number of unread low-stock
 * alerts. Re-checks every 60 seconds and whenever stock changes
 * (pages fire the "inventory:changed" event after a write).
 */
import { Bell } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import client from '../api/client.js';

export const INVENTORY_CHANGED = 'inventory:changed';
export const notifyInventoryChanged = () => window.dispatchEvent(new Event(INVENTORY_CHANGED));

export default function AlertBadge() {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    client.get('/alerts').then((res) => setCount(res.data.length)).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener(INVENTORY_CHANGED, refresh);
    return () => { clearInterval(timer); window.removeEventListener(INVENTORY_CHANGED, refresh); };
  }, [refresh]);

  const label = count === 1 ? '1 unread low-stock alert' : `${count} unread low-stock alerts`;
  return (
    <Link to="/#alerts" className="btn btn-ghost btn-icon icon-with-badge" aria-label={label} title={label}>
      <Bell size={20} aria-hidden="true" />
      {count > 0 && <span className="count-badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
