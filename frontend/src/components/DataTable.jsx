/*
 * components/DataTable.jsx - Reusable table with loading, error and empty
 * states and simple client-side pagination.
 *
 * columns: [{ key, header, render?(row), align?: 'right' }]
 * The table scrolls sideways inside its own box on small screens, so the
 * page itself never scrolls horizontally.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

import { EmptyState, ErrorState, LoadingRows } from './StateMessage.jsx';

export default function DataTable({
  columns, rows, rowKey = 'id', caption, loading, error, onRetry,
  emptyTitle, emptyMessage, emptyAction, pageSize = 10, footer,
}) {
  const [page, setPage] = useState(0);
  const total = rows?.length || 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => { if (page >= pageCount) setPage(0); }, [page, pageCount]);

  if (loading && !rows) return <div className="table-wrap"><LoadingRows /></div>;
  if (error) return <div className="table-wrap"><ErrorState message={error} onRetry={onRetry} /></div>;
  if (!total) {
    return (
      <div className="table-wrap">
        <EmptyState title={emptyTitle} message={emptyMessage} action={emptyAction} />
      </div>
    );
  }

  const start = page * pageSize;
  const visible = rows.slice(start, start + pageSize);

  return (
    <div>
      <div className="table-wrap" aria-busy={loading || undefined}>
        <table className="data">
          {caption && <caption className="visually-hidden">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col" className={col.align === 'right' ? 'align-right' : undefined}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((col) => (
                  <td key={col.key} className={col.align === 'right' ? 'align-right num' : undefined}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer}
        </table>
      </div>
      {pageCount > 1 && (
        <div className="table-footer">
          <span>Showing {start + 1} to {Math.min(start + pageSize, total)} of {total}</span>
          <div className="pager">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage((p) => p - 1)} disabled={page === 0}>
              <ChevronLeft size={16} aria-hidden="true" />Previous
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage((p) => p + 1)} disabled={page >= pageCount - 1}>
              Next<ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
