/*
 * hooks/useUnreadAlerts.js - Number of unread low-stock alerts.
 * Refreshes every 60 seconds and whenever a page reports a stock change
 * (the "inventory:changed" event fired after every write).
 */
import { useCallback, useEffect, useState } from 'react';

import client from '../api/client.js';

export const INVENTORY_CHANGED = 'inventory:changed';
export const notifyInventoryChanged = () => window.dispatchEvent(new Event(INVENTORY_CHANGED));

export default function useUnreadAlerts() {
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
  return count;
}
