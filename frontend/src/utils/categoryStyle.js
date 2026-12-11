/*
 * utils/categoryStyle.js - Colour tone and icon for each category, plus
 * initials for item tiles (ported from the Money component's category map).
 * Tones 1-6 map to the teal / orange / sky / violet / amber / rose tokens.
 */
import { Cable, CupSoda, Package, PencilLine, ShoppingBasket, SprayCan } from 'lucide-react';

const KNOWN = {
  grocery: { tone: 1, icon: ShoppingBasket },
  beverages: { tone: 3, icon: CupSoda },
  electronics: { tone: 4, icon: Cable },
  stationery: { tone: 5, icon: PencilLine },
  'personal care': { tone: 6, icon: SprayCan },
};

/** Same category name always gets the same tone, even for new categories. */
export function categoryStyle(name = '') {
  const known = KNOWN[name.toLowerCase()];
  if (known) return known;
  const hash = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return { tone: (hash % 6) + 1, icon: Package };
}

export const toneVar = (tone) => `var(--color-chart-${tone})`;

export function initials(name = '') {
  const words = name.replace(/[^A-Za-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] || '?').slice(0, 2).toUpperCase();
}
