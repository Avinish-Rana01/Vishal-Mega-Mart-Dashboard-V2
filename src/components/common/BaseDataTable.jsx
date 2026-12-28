import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown, ChevronLeft, ChevronRight, Search, Inbox, Loader2 } from 'lucide-react';
import TruckLoader from './TruckLoader';
import useMobileViewport from '../../hooks/useMobileViewport';

export const ENABLE_TRUCK_LOADER = false;

// Keep scroll updates local so a swipe doesn't re-render the table's rows.
function MobileTableNavigation({ viewportRef }) {
  const [canGoLeft, setCanGoLeft] = useState(false);
  const [canGoRight, setCanGoRight] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    const update = () => {
      setCanGoLeft(viewport.scrollLeft > 1);
      setCanGoRight(viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1);
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(viewport.querySelector('table'));
    viewport.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', update);
    };
  }, [viewportRef]);

  if (!canGoLeft && !canGoRight) return null;
  const move = direction => {
    const viewport = viewportRef.current;
    viewport.scrollBy({
      left: direction * viewport.clientWidth * 0.8,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  return (
    <div className="vmm-column-nav">
      <button type="button" aria-label="Previous columns" disabled={!canGoLeft} onClick={() => move(-1)}>
        <ChevronLeft size={18} />
      </button>
      Swipe to see more columns
      <button type="button" aria-label="Next columns" disabled={!canGoRight} onClick={() => move(1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

/**
 * Pure React Data Table Component
 * Completely flicker-free: No jQuery DataTables DOM destruction or remounting.
 * Modern, clean DashboardDataGrid design system.
 */
export default function BaseDataTable({
  columns = [],
  data = [],
  totals = null,
  isLoading = false,
  skeletonRowsCount = 10,
  onRowClick = null,
  striped = true,
  searchQuery = '',
  emptyTitle = null,
  emptySubtitle = null,
  containerClassName = "vmm-table-container",
  tableClassName = "vmm-table",
  ordering = true,
  onSortChange = null,
  externalSortCol = null,
  externalSortDir = null,
  getRowClassName = null,
  getRowStyle = null
}) {
  const viewportRef = useRef(null);
  const isMobile = useMobileViewport();
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState(null); // 'asc' | 'desc' | null

  // Use external sort state if server-side sorting is enabled
  const activeSortCol = onSortChange ? externalSortCol : sortCol;
  const activeSortDir = onSortChange ? (externalSortDir ? String(externalSortDir).toLowerCase() : null) : sortDir;

  const handleSort = (colKey, colSortKey) => {
    if (!ordering) return;
    // colSortKey is the DB-level column name (if specified via col.sortKey), otherwise falls back to colKey
    const serverKey = colSortKey || colKey;
    
    if (onSortChange) {
      // Server-side sorting: delegate to parent using the DB column name
      let newDir;
      const isSameCol = Boolean(activeSortCol && serverKey && activeSortCol.toLowerCase() === serverKey.toLowerCase());
      if (!isSameCol) {
        newDir = 'asc';
      } else if (activeSortDir === 'asc') {
        newDir = 'desc';
      } else {
        newDir = null;
      }
      onSortChange(newDir ? serverKey : null, newDir);
    } else {
      // Client-side sorting (uses frontend key for local array access)
      if (sortCol !== colKey) {
        setSortCol(colKey);
        setSortDir('asc');
      } else if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortCol(null);
        setSortDir(null);
      }
    }
  };

  const sortedData = useMemo(() => {
    // Skip client-side sorting when server-side sorting is active
    if (onSortChange) return data;
    if (!ordering || !sortCol || !sortDir) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sortCol];
      const bVal = b[sortCol];
      if (aVal === bVal) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return sortDir === 'asc'
        ? String(aVal).localeCompare(String(bVal), undefined, { numeric: true })
        : String(bVal).localeCompare(String(aVal), undefined, { numeric: true });
    });
  }, [data, ordering, sortCol, sortDir, onSortChange]);

  const placeholderRowCount = Math.max(Number(skeletonRowsCount) || 10, 10);

  /** Map column alignment config to its corresponding CSS modifier class. */
  const getAlignClass = (align) =>
    align === 'left'
      ? 'vmm-col-align-left'
      : align === 'right'
      ? 'vmm-col-align-right'
      : 'vmm-col-align-center';

  const renderLoadingPlaceholderRows = () => {
    if (columns.length === 0) {
      return (
        <tr className="vmm-tr vmm-loading-placeholder-row" aria-hidden="true">
          <td colSpan={1} style={{ border: 'none' }}>
            <div style={{ minHeight: `${placeholderRowCount * 36}px` }} />
          </td>
        </tr>
      );
    }

    return Array.from({ length: placeholderRowCount }).map((_, rowIdx) => (
      <tr
        key={`vmm-loading-row-${rowIdx}`}
        className="vmm-tr vmm-loading-placeholder-row"
        aria-hidden="true"
      >
        {columns.map((col, colIdx) => {
          const widthPct = 55 + ((rowIdx * 17 + colIdx * 23) % 35);
          return (
            <td
              key={col.key || colIdx}
              className={`${getAlignClass(col.align)} ${col.className || ''}`.trim()}
              style={col.width ? { width: col.width } : undefined}
            >
              <span
                className="vmm-table-skeleton-bar"
                style={{ width: `${widthPct}%` }}
              />
            </td>
          );
        })}
      </tr>
    ));
  };

  const table = (
    <div className={containerClassName} ref={viewportRef}>
      <div className="dt-container" style={{ position: 'relative', minWidth: '100%', width: 'max-content' }}>
        {isLoading && (
          <div className="vmm-table-loading-overlay">
            {ENABLE_TRUCK_LOADER ? (
              <TruckLoader label="Loading records..." />
            ) : (
              <div className="vmm-table-loader-pill" role="status" aria-live="polite">
                <Loader2 size={14} className="vmm-table-spinner" />
                <span>Loading records...</span>
              </div>
            )}
          </div>
        )}
        <table className={`${tableClassName} dataTable ${striped ? 'vmm-table-striped' : ''}`}>
          <thead>
            <tr>
              {columns.map((col) => {
                const isSortable = col.sortable !== false && ordering;
                const effectiveSortKey = col.sortKey || col.key;
                const isSorted = Boolean(activeSortCol && effectiveSortKey && activeSortCol.toLowerCase() === effectiveSortKey.toLowerCase());
                return (
                  <th 
                    key={col.key} 
                    className={`vmm-th ${getAlignClass(col.align)} ${col.className || ''} ${isSortable ? 'sortable' : ''} ${isSorted ? 'sorted' : ''}`.trim()}
                    onClick={() => isSortable && handleSort(col.key, col.sortKey)}
                    style={col.width ? { width: col.width } : undefined}
                  >
                    <div className="vmm-th-content">
                      <span className="dt-column-title">{col.label}</span>
                      {isSortable && (
                        <span className="vmm-sort-icon-box">
                          {isSorted ? (
                            activeSortDir === 'asc' ? (
                              <ArrowUp size={13} strokeWidth={2.2} className="vmm-sort-active" />
                            ) : (
                              <ArrowDown size={13} strokeWidth={2.2} className="vmm-sort-active" />
                            )
                          ) : (
                            <ArrowUpDown size={13} strokeWidth={2} className="vmm-sort-idle" />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedData.length === 0 ? (
              isLoading ? (
                renderLoadingPlaceholderRows()
              ) : (
                <tr>
                  <td colSpan={columns.length} style={{ textAlign: 'center', padding: '48px 20px', color: '#94a3b8' }}>
                    {searchQuery && String(searchQuery).trim() ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '110px' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                          <Search size={20} />
                        </div>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#334155' }}>
                          {emptyTitle || 'No matching records found'}
                        </span>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                          {emptySubtitle || `No results match "${searchQuery}". Try adjusting your search term.`}
                        </span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '110px' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
                          <Inbox size={20} />
                        </div>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#475569' }}>
                          {emptyTitle || 'No Data Available'}
                        </span>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                          {emptySubtitle || 'There are currently no records for the selected filters.'}
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              )
            ) : (
              sortedData.map((row, rowIdx) => {
                const customRowClass = getRowClassName ? getRowClassName(row, rowIdx) : '';
                const customRowStyle = getRowStyle ? getRowStyle(row, rowIdx) : undefined;
                return (
                  <tr 
                    key={rowIdx} 
                    onClick={() => onRowClick && onRowClick(row)}
                    style={{ cursor: onRowClick ? 'pointer' : 'default', ...(customRowStyle || {}) }}
                    className={`vmm-tr ${customRowClass || ''}`.trim()}
                  >
                    {columns.map((col) => (
                      <td key={col.key} className={`${getAlignClass(col.align)} ${col.className || ''}`.trim()} style={col.width ? { width: col.width } : undefined}>
                        {col.render ? col.render(row[col.key], row, rowIdx) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
          {totals && (
            <tfoot>
              <tr>
                {columns.map((col, idx) => (
                  <td key={col.key} className={getAlignClass(col.align)} style={col.width ? { width: col.width } : undefined}>
                    {idx === 0
                      ? totals[col.key] || 'TOTAL'
                      : totals[col.key] !== undefined
                      ? totals[col.key]
                      : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );

  return (
    <>
      {isMobile && <MobileTableNavigation viewportRef={viewportRef} />}
      {table}
    </>
  );
}
