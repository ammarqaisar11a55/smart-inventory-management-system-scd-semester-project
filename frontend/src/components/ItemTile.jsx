/*
 * components/ItemTile.jsx - Product initials in a tinted square, with a small
 * badge icon (ported from the Money component's MerchantTile). The tile is
 * neutral grey on purpose: category colour is kept for the charts. Decorative:
 * the product name is always written next to it.
 */
import { categoryStyle, initials } from '../utils/categoryStyle.js';

export default function ItemTile({ name, category, badgeIcon: BadgeIcon }) {
  const { icon: CategoryIcon } = categoryStyle(category);
  const Icon = BadgeIcon || CategoryIcon;
  return (
    <span className="tile-wrap" aria-hidden="true">
      <span className="tile">{initials(name)}</span>
      <span className="tile-badge"><Icon size={10} /></span>
    </span>
  );
}
