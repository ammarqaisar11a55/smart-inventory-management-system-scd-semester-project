/*
 * components/dashboard/MovementFeed.jsx - Recent stock movements grouped by
 * day (ported from the Money component's transaction list): search box,
 * removable category filter chip, net units per day, and one row per
 * movement with an item tile.
 */
import { ArrowDownToLine, ArrowUpFromLine, Search, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import ItemTile from '../ItemTile.jsx';
import { EmptyState } from '../StateMessage.jsx';

const easeOut = [0.23, 1, 0.32, 1];
const PAGE = 20;

function dayLabel(iso) {
  const today = new Date();
  const day = new Date(`${iso}T12:00:00`);
  const diff = Math.round((new Date(today.toDateString()) - new Date(day.toDateString())) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return day.toLocaleDateString('en-PK', { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function MovementFeed({ movements, productsById, category, onClearCategory }) {
  const reduce = useReducedMotion();
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const q = query.trim().toLowerCase();

  const visible = movements.filter((m) => {
    const product = productsById[m.product_id];
    return (!category || product?.category_id === category.category_id)
      && (!q || m.product_name?.toLowerCase().includes(q) || product?.sku.toLowerCase().includes(q));
  });
  const groups = [];
  for (const m of visible.slice(0, shown)) {
    const date = m.created_at.slice(0, 10);
    const last = groups.at(-1);
    if (last && last.date === date) last.items.push(m);
    else groups.push({ date, items: [m] });
  }

  return (
    <section className="card flush" aria-labelledby="feed-title">
      <div className="feed-head">
        <div className="feed-title">
          <h2 id="feed-title">Recent stock movements</h2>
          <AnimatePresence initial={false}>
            {category && (
              <motion.button type="button" className="chip" aria-label={`Remove ${category.category_name} filter`}
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.15, ease: easeOut }} onClick={onClearCategory}>
                {category.category_name}
                <X size={12} aria-hidden="true" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <div className="input-icon">
          <Search size={16} aria-hidden="true" />
          <input className="input" type="search" placeholder="Search products" aria-label="Search movements by product"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState title="Nothing matches" message="Try another product, or clear the filter."
          action={(
            <button type="button" className="btn btn-secondary btn-sm"
              onClick={() => { setQuery(''); onClearCategory(); }}>Clear search</button>
          )} />
      ) : (
        <div>
          {groups.map((g) => {
            const net = g.items.reduce((sum, m) => sum + (m.movement_type === 'IN' ? m.quantity : -m.quantity), 0);
            return (
              <div key={g.date}>
                <div className="feed-day">
                  <strong>{dayLabel(g.date)}</strong>
                  <span className="num">{net > 0 ? '+' : net < 0 ? '−' : ''}{Math.abs(net).toLocaleString('en-PK')} units net</span>
                </div>
                <ul className="feed-list">
                  {g.items.map((m) => {
                    const product = productsById[m.product_id];
                    const isIn = m.movement_type === 'IN';
                    const time = new Date(m.created_at).toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' });
                    return (
                      <motion.li key={m.id} className="feed-row" initial={reduce ? false : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: easeOut }}>
                        <ItemTile name={m.product_name} category={product?.category_name}
                          badgeIcon={isIn ? ArrowDownToLine : ArrowUpFromLine} />
                        <div className="feed-main">
                          <span className="feed-name">{m.product_name}</span>
                          <span className="feed-sub">
                            {isIn ? 'Stock in' : 'Sale'} · {product?.category_name || 'Product'} · {time}{m.user_name ? ` · ${m.user_name}` : ''}
                          </span>
                        </div>
                        <span className={isIn ? 'feed-amt text-success' : 'feed-amt'}>
                          {isIn ? '+' : '−'}{m.quantity.toLocaleString('en-PK')}
                          <span className="visually-hidden"> units {isIn ? 'received' : 'sold'}</span>
                        </span>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          <div className="feed-more row">
            {visible.length > shown && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown((n) => n + PAGE)}>
                Show more
              </button>
            )}
            <Link className="btn btn-ghost btn-sm" to="/stock">Full movement history</Link>
          </div>
        </div>
      )}
    </section>
  );
}
