/*
 * components/AlertBadge.jsx - Bell icon with the number of unread low-stock
 * alerts (shown in the phone header; on desktop the count sits on the
 * Dashboard item in the sidebar).
 */
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';

import useUnreadAlerts from '../hooks/useUnreadAlerts.js';

export { notifyInventoryChanged } from '../hooks/useUnreadAlerts.js';

export default function AlertBadge() {
  const count = useUnreadAlerts();
  const label = count === 1 ? '1 unread low-stock alert' : `${count} unread low-stock alerts`;
  return (
    <Link to="/#alerts" className="btn btn-ghost btn-icon icon-with-badge" aria-label={label} title={label}>
      <Bell size={18} aria-hidden="true" />
      {count > 0 && <span className="count-badge alert" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
