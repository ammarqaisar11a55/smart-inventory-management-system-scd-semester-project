/*
 * components/FilterBar.jsx - Lays out filter controls in a responsive grid
 * (one column on phones, several on desktop) with a "Clear filters" button.
 */
import { FilterX } from 'lucide-react';

export default function FilterBar({ children, onClear, label = 'Filters' }) {
  return (
    <section className="card" aria-label={label}>
      <div className="filter-bar">
        {children}
        {onClear && (
          <button type="button" className="btn btn-ghost" onClick={onClear}>
            <FilterX size={16} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
