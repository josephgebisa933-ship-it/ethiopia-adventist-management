/**
 * DataTable — reusable paginated table with search bar.
 * Props: columns, data, total, page, limit, onPageChange, onSearch,
 *        loading, emptyMessage, searchPlaceholder, actions (JSX)
 */
import React, { useState } from 'react';
import { HiOutlineMagnifyingGlass, HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import LoadingSpinner from './LoadingSpinner.jsx';
import EmptyState from './EmptyState.jsx';

export default function DataTable({
  columns = [], data = [], total = 0, page = 1, limit = 25,
  onPageChange, onSearch, loading = false,
  emptyMessage = 'No records found.',
  searchPlaceholder = 'Search…',
  actions,
}) {
  const [searchVal, setSearchVal] = useState('');
  const totalPages = Math.ceil(total / limit) || 1;

  const handleSearch = (e) => {
    e.preventDefault();
    if (onSearch) onSearch(searchVal.trim());
  };

  return (
    <div>
      {/* Toolbar */}
      <div className="dt-toolbar">
        <form onSubmit={handleSearch} className="dt-search-form">
          <div className="dt-search-wrap">
            <HiOutlineMagnifyingGlass size={16} className="dt-search-icon" />
            <input
              className="dt-search"
              type="search"
              placeholder={searchPlaceholder}
              value={searchVal}
              onChange={(e) => { setSearchVal(e.target.value); if (!e.target.value && onSearch) onSearch(''); }}
            />
          </div>
        </form>
        {actions && <div className="dt-actions">{actions}</div>}
      </div>

      {/* Table */}
      <div className="dt-wrapper">
        {loading ? (
          <LoadingSpinner message="Loading records…" />
        ) : data.length === 0 ? (
          <EmptyState title={emptyMessage} />
        ) : (
          <table className="table-amms">
            <thead>
              <tr>{columns.map((col) => (
                <th key={col.key} style={col.style || {}}>{col.label}</th>
              ))}</tr>
            </thead>
            <tbody>
              {data.map((row, ri) => (
                <tr key={row.id || ri}>
                  {columns.map((col) => (
                    <td key={col.key} style={col.style || {}}>
                      {col.render ? col.render(row) : (row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {!loading && total > 0 && (
        <div className="dt-pagination">
          <span className="dt-count">
            Showing {Math.min((page - 1) * limit + 1, total)}–{Math.min(page * limit, total)} of {total}
          </span>
          <div className="dt-pages">
            <button className="dt-pg-btn" disabled={page <= 1}
              onClick={() => onPageChange && onPageChange(page - 1)}>
              <HiChevronLeft size={16} />
            </button>
            <span className="dt-pg-info">{page} / {totalPages}</span>
            <button className="dt-pg-btn" disabled={page >= totalPages}
              onClick={() => onPageChange && onPageChange(page + 1)}>
              <HiChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      <style>{`
        .dt-toolbar { display:flex; align-items:center; gap:.75rem; margin-bottom:1rem; flex-wrap:wrap; }
        .dt-search-form { flex:1; min-width:200px; }
        .dt-search-wrap { position:relative; }
        .dt-search-icon { position:absolute; left:.7rem; top:50%; transform:translateY(-50%); color:var(--color-muted); pointer-events:none; }
        .dt-search { width:100%; padding:.5rem .9rem .5rem 2.1rem; border:1.5px solid var(--color-border); border-radius:var(--radius-md); font-size:.875rem; outline:none; background:#fff; }
        .dt-search:focus { border-color:var(--color-primary-light); box-shadow:0 0 0 3px rgba(39,86,163,.12); }
        .dt-actions { display:flex; gap:.5rem; flex-wrap:wrap; }
        .dt-wrapper { overflow-x:auto; border-radius:var(--radius-md); border:1px solid var(--color-border); }
        .dt-pagination { display:flex; align-items:center; justify-content:space-between; margin-top:.75rem; flex-wrap:wrap; gap:.5rem; }
        .dt-count { font-size:.8rem; color:var(--color-muted); }
        .dt-pages { display:flex; align-items:center; gap:.5rem; }
        .dt-pg-btn { background:none; border:1.5px solid var(--color-border); border-radius:var(--radius-sm); padding:4px 8px; cursor:pointer; display:flex; align-items:center; }
        .dt-pg-btn:disabled { opacity:.4; cursor:not-allowed; }
        .dt-pg-btn:hover:not(:disabled) { background:var(--color-primary-50); }
        .dt-pg-info { font-size:.82rem; color:var(--color-text); }
      `}</style>
    </div>
  );
}
