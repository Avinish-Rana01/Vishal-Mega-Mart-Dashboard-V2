import React, { useState, useMemo, useEffect, useRef } from 'react';
import { exportFormattedExcel } from '../../utils/excelExport';
import { Search, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, FileSpreadsheet } from 'lucide-react';
import BaseDataTable from './BaseDataTable';
import useMobileViewport from '../../hooks/useMobileViewport';
import ExportOptionsModal from './ExportOptionsModal';
import { useStreamingExport } from '../../hooks/useStreamingExport';
import { getActiveUserId } from '../../services/stockService';
import './LiveStockDataTable.css';

export default function ReportDataTableCard({
  mobileList,
  columns = [],
  data = [],
  exportData = null,
  isLoading = false,
  isRefreshing = false,
  skeletonRowsCount = 10,
  striped = true,
  onRowClick = null,
  totals = null,
  pageIndex = 1,
  onPageChange = null,
  pageSize = 10,
  onPageSizeChange = null,
  totalRecords = 0,
  exportFileName = "Report.xlsx",
  onSearch = null,
  searchPlaceholder = "Search Records",
  searchValue = undefined,
  onSortChange = null,
  sortColumn = null,
  sortDirection = null,
  reportName = null,
  exportParams = {},
  exportFilters = {},
  directExport = false,
  showExport = true,
  extraToolbarActions = null,
  tableClassName = "vmm-table",
  getRowClassName = null,
  getRowStyle = null
}) {
  const isMobile = useMobileViewport();
  const MobileList = isMobile && mobileList?.component;
  const [internalSearch, setInternalSearch] = useState(searchValue || '');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Merge exportFilters and exportParams for universal compatibility across reports and modal boxes
  const activeExportParams = useMemo(() => ({
    ...(exportFilters && typeof exportFilters === 'object' ? exportFilters : {}),
    ...(exportParams && typeof exportParams === 'object' ? exportParams : {})
  }), [exportFilters, exportParams]);

  const onSearchRef = useRef(onSearch);
  onSearchRef.current = onSearch;

  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  const prevSearchRef = useRef(searchValue || '');
  const isMountedRef = useRef(false);

  // Keep internalSearch in sync if controlled searchValue changes
  useEffect(() => {
    if (searchValue !== undefined) {
      setInternalSearch(searchValue);
      prevSearchRef.current = searchValue;
    }
  }, [searchValue]);

  // Debounce server-side search callback if provided (only when search text actually changes)
  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      return;
    }

    if (prevSearchRef.current === internalSearch) {
      return;
    }
    prevSearchRef.current = internalSearch;

    if (!onSearchRef.current) return;

    const handler = setTimeout(() => {
      onSearchRef.current?.(internalSearch);
      if (onPageChangeRef.current) {
        onPageChangeRef.current(1);
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [internalSearch]);

  // Maintain previously loaded rows so pagination / sorting swaps data seamlessly without showing skeleton
  const [displayData, setDisplayData] = useState(data || []);

  useEffect(() => {
    if (data && data.length > 0) {
      setDisplayData(data);
    } else if (!isLoading && !isRefreshing) {
      // Only set to empty if loading has finished and the result is truly empty
      setDisplayData([]);
    }
  }, [data, isLoading, isRefreshing]);

  // Filter Data Internally only if onSearch is NOT provided (client-side fallback)
  const filteredData = useMemo(() => {
    const sourceData = (data && data.length > 0) ? data : displayData;
    if (onSearch || !internalSearch.trim()) return sourceData;
    const term = internalSearch.toLowerCase();
    return sourceData.filter((row) => {
      return columns.some((col) => {
        const val = row[col.key];
        return val !== undefined && val !== null && String(val).toLowerCase().includes(term);
      });
    });
  }, [data, displayData, internalSearch, columns, onSearch]);

  const { isExporting, progressPercent, exportError, startExport, cancelExport } = useStreamingExport();

  // Triggered when user clicks "Export Data To Excel" button in toolbar
  const handleExportButtonClick = () => {
    if (reportName) {
      if (directExport) {
        handleModalExportConfirm({
          preset: 'custom',
          fromDate: activeExportParams?.fromDate || activeExportParams?.stockDate,
          toDate: activeExportParams?.toDate || activeExportParams?.stockDate,
          searchTerm: internalSearch
        });
        return;
      }
      setIsExportModalOpen(true);
      return;
    }
    handleExportCSV();
  };

  // Triggered when user confirms from the ExportOptionsModal (or called directly via directExport)
  const handleModalExportConfirm = ({ preset, fromDate, toDate, searchTerm: modalSearchTerm }) => {
    setIsExportModalOpen(false);

    const activeUid = getActiveUserId();
    const params = new URLSearchParams();
    params.append('reportName', reportName);
    params.append('format', 'xlsx');

    // Bind base export params (e.g. storeCode, vendorCode, etc.), excluding dates
    if (activeExportParams && typeof activeExportParams === 'object') {
      Object.entries(activeExportParams).forEach(([k, v]) => {
        if (k.toLowerCase() === 'fromdate' || k.toLowerCase() === 'todate') {
          return; // Modal selection takes absolute precedence
        }
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          params.append(k, String(v).trim());
        }
      });
    }

    // Apply the chosen dates from the modal (if preset is full, fromDate/toDate stay empty -> full lifetime)
    if (fromDate) {
      params.append('fromDate', fromDate);
    }
    if (toDate) {
      params.append('toDate', toDate);
    }

    // Ensure userId is present for role-based scoping
    if (!params.has('userId') && !params.has('user')) {
      if (activeUid) {
        params.append('userId', String(activeUid));
      }
    }

    // Apply search filter if selected in modal
    if (modalSearchTerm && modalSearchTerm.trim()) {
      params.append('searchTerm', modalSearchTerm.trim());
    }

    // Ensure current sorting is passed if applicable
    if (sortColumn && !params.has('sortColumn')) {
      params.append('sortColumn', sortColumn);
    }
    if (sortDirection && !params.has('sortDirection')) {
      params.append('sortDirection', sortDirection);
    }

    const apiBase = import.meta.env.VITE_API_BASE_URL || '';
    const downloadUrl = `${apiBase}/api/reports/export?${params.toString()}`;
    const defaultName = (exportFileName && exportFileName.toLowerCase().endsWith('.xlsx'))
      ? exportFileName
      : `${reportName}_${new Date().toISOString().slice(0, 10)}.xlsx`;

    startExport({
      downloadUrl,
      fileName: defaultName,
      totalRecords,
      onNoData: () => {
        setToastMessage({
          title: 'No Records Found',
          message: 'No data exists for the selected date range and filter criteria. Export cancelled.'
        });
        setTimeout(() => setToastMessage(null), 5000);
      },
      onError: (err) => {
        setToastMessage({
          title: 'Export Failed',
          message: err.message || 'An error occurred while streaming report.'
        });
        setTimeout(() => setToastMessage(null), 5000);
      }
    });
  };

  // Handle Export to formatted XLSX (matching C# MiniExcel server styling) or CSV
  const handleExportCSV = async () => {
    const exportSource = (exportData && Array.isArray(exportData) && exportData.length > 0) ? exportData : filteredData;
    if (!exportSource || exportSource.length === 0) return;
    
    // Filter out action columns and non-data columns
    const exportableCols = columns.filter(c => 
      c.key !== 'actions' && 
      c.key !== 'action' && 
      !String(c.label || '').toUpperCase().includes('ACTION')
    );

    const fileName = exportFileName || "Report.xlsx";
    const isCsvRequested = fileName.toLowerCase().endsWith('.csv');
    const columnHeaders = exportableCols.map(col => col.label || col.key);

    // Build row objects with header labels as keys
    const sheetData = exportSource.map(row => {
      const rowObj = {};
      exportableCols.forEach(col => {
        const val = row[col.key];
        rowObj[col.label || col.key] = (val === null || val === undefined) ? null : val;
      });
      return rowObj;
    });

    if (!isCsvRequested) {
      try {
        const sheetName = fileName.replace(/\.xlsx$/i, '');
        await exportFormattedExcel({
          rows: sheetData,
          headers: columnHeaders,
          fileName,
          sheetName
        });
        return;
      } catch (err) {
        console.error('XLSX export error, falling back to CSV:', err);
      }
    }

    // CSV Fallback / CSV requested
    const headers = exportableCols.map(c => `"${String(c.label || c.key).replace(/"/g, '""')}"`).join(',');
    const csvRows = exportSource.map(row => {
      return exportableCols.map(col => {
        let val = row[col.key];
        if (val === null || val === undefined) val = '';
        val = String(val).replace(/"/g, '""');
        return `"${val}"`;
      }).join(',');
    });

    const csvContent = "\uFEFF" + [headers, ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    const finalCsvName = fileName.replace(/\.xlsx$/i, '.csv');
    link.setAttribute("download", finalCsvName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const pageSizeDropdownRef = useRef(null);
  const pageSizeOptions = [10, 25, 50, 100];

  // Close pageSize dropdown on click outside without blocking other clicks
  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleClickOutside = (e) => {
      if (pageSizeDropdownRef.current && !pageSizeDropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isDropdownOpen]);

  const effectiveTotal = onSearch ? totalRecords : (internalSearch.trim() ? filteredData.length : totalRecords);
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize));

  // Clamp pageIndex if out of bounds (e.g. after filter reduces count or pageSize increases)
  useEffect(() => {
    if (effectiveTotal > 0 && pageIndex > totalPages && onPageChange) {
      onPageChange(totalPages);
    }
  }, [effectiveTotal, pageIndex, totalPages, onPageChange]);

  // Smooth Left/Right arrow-key pagination across all report tables & paginated modals
  useEffect(() => {
    if (!onPageChange || totalPages <= 1) return;

    const handlePageArrow = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (isLoading || isRefreshing) return;

      const target = e.target;
      if (target && target instanceof Element) {
        if (target.closest('input, textarea, select, [contenteditable="true"], [role="listbox"], [role="menu"], [role="combobox"], [role="tablist"]')) {
          return;
        }
        if (target.isContentEditable) return;
      }
      if (window.getSelection()?.isCollapsed === false) return;

      if (e.key === 'ArrowRight' && pageIndex < totalPages) {
        e.preventDefault();
        onPageChange(pageIndex + 1);
      } else if (e.key === 'ArrowLeft' && pageIndex > 1) {
        e.preventDefault();
        onPageChange(pageIndex - 1);
      }
    };

    window.addEventListener('keydown', handlePageArrow);
    return () => window.removeEventListener('keydown', handlePageArrow);
  }, [onPageChange, pageIndex, totalPages, isLoading, isRefreshing]);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, pageIndex - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);
    
    if (end - start < maxVisible - 1) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };
  const pageNumbers = getPageNumbers();

  const isDataEmpty = onSearch ? data.length === 0 : filteredData.length === 0;
  const startEntry = effectiveTotal === 0 || isDataEmpty ? 0 : Math.min((pageIndex - 1) * pageSize + 1, effectiveTotal);
  const endEntry = effectiveTotal === 0 || isDataEmpty ? 0 : Math.min(pageIndex * pageSize, effectiveTotal);

  return (
    <div className={MobileList ? 'ls-table-wrapper vmm-registration-list' : 'ls-table-wrapper'}>
      
      <div className="ls-toolbar-top">
        <div className="ls-toolbar-left">
          {showExport && (
            isExporting ? (
              <div className="ls-export-progress-container" title="Exporting Excel (.xlsx)">
                <div className="ls-export-progress-track">
                  <div 
                    className={`ls-export-progress-bar ${progressPercent > 0 ? '' : 'indeterminate'}`} 
                    style={{ width: `${Math.max(5, progressPercent)}%` }} 
                  />
                </div>
                <div className="ls-export-progress-label">
                  <svg className="ls-export-spinner animate-spin" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="12" />
                  </svg>
                  <span>
                    {progressPercent > 0 && progressPercent < 100
                      ? `Exporting: ${progressPercent}%`
                      : 'Exporting Excel...'}
                  </span>
                  <button 
                    type="button" 
                    className="ls-export-cancel-btn" 
                    onClick={cancelExport} 
                    title="Cancel Export"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ) : (
              <button 
                className="ls-export-btn" 
                onClick={handleExportButtonClick}
                disabled={isLoading || isRefreshing}
              >
                <FileSpreadsheet size={14} strokeWidth={2.1} aria-hidden="true" />
                <span>Export to Excel</span>
              </button>
            )
          )}
          {extraToolbarActions}

          <div className="ls-entries-select">
            <span>Rows:</span>
            
            <div className="custom-select-container" ref={pageSizeDropdownRef} style={{ position: 'relative' }}>
              <div 
                className={`custom-select-trigger ${isDropdownOpen ? 'open' : ''}`}
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              >
                {pageSize}
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'transform 0.2s', transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </div>
              
              {isDropdownOpen && (
                <div className="custom-select-menu">
                  {pageSizeOptions.map(option => (
                    <div 
                      key={option} 
                      className={`custom-select-option ${pageSize === option ? 'selected' : ''}`}
                      onClick={() => {
                        if (onPageSizeChange) {
                          onPageSizeChange(option);
                        }
                        if (onPageChange) {
                          onPageChange(1);
                        }
                        setIsDropdownOpen(false);
                      }}
                    >
                      {option}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="ls-toolbar-right">
          <div className="ls-search-box">
            <Search size={14} className="ls-search-icon" aria-hidden="true" />
            <input 
              type="text" 
              placeholder={searchPlaceholder} 
              value={internalSearch}
              onChange={(e) => setInternalSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {MobileList ? (
        <MobileList
          titleKey={mobileList.titleKey}
          pageIndex={pageIndex}
          columns={columns}
          rows={filteredData}
          loading={isLoading || isRefreshing}
          search={internalSearch}
          sortColumn={sortColumn}
          sortDirection={sortDirection}
          onSortChange={onSortChange}
          getRowClassName={getRowClassName}
        />
      ) : (
        <BaseDataTable
          columns={columns}
          data={filteredData}
          searchQuery={internalSearch}
          isLoading={Boolean(isLoading || isRefreshing)}
          skeletonRowsCount={Math.max(Number(skeletonRowsCount) || 10, 10)}
          onRowClick={onRowClick}
          striped={striped}
          totals={totals}
          enablePagination={false}
          searching={false}
          lengthChange={false}
          domConfig='<"top">rt<"clear">'
          containerClassName="vmm-table-container"
          tableClassName={tableClassName}
          onSortChange={onSortChange}
          externalSortCol={sortColumn}
          externalSortDir={sortDirection}
          getRowClassName={getRowClassName}
          getRowStyle={getRowStyle}
        />
      )}
      
      <div className="ls-toolbar-bottom">
        <div className="ls-pagination-info">
          Showing <strong>{startEntry}</strong> to <strong>{endEntry}</strong> of <strong>{effectiveTotal.toLocaleString('en-IN')}</strong> records
        </div>
        
        <div className="ls-pagination-right">
          <span className="ls-pagination-range">
            {startEntry} - {endEntry} of {effectiveTotal.toLocaleString('en-IN')}
          </span>
          <div className="ls-pagination-controls">
            <button 
              type="button"
              className="ls-page-btn ls-page-btn-icon" 
              onClick={() => !isLoading && onPageChange && onPageChange(1)}
              disabled={pageIndex <= 1}
              aria-label="First page"
              title="First page"
            >
              <ChevronsLeft size={14} />
            </button>
            <button 
              type="button"
              className="ls-page-btn ls-page-btn-icon" 
              onClick={() => !isLoading && onPageChange && onPageChange(pageIndex - 1)}
              disabled={pageIndex <= 1}
              aria-label="Previous page"
              title="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            
            {pageNumbers.map(pg => (
              <button 
                type="button"
                key={pg} 
                className={`ls-page-btn ${pageIndex === pg ? 'active' : ''}`}
                onClick={() => !isLoading && onPageChange && onPageChange(pg)}
              >
                {pg}
              </button>
            ))}

            <button 
              type="button"
              className="ls-page-btn ls-page-btn-icon" 
              onClick={() => !isLoading && onPageChange && onPageChange(pageIndex + 1)}
              disabled={pageIndex >= totalPages}
              aria-label="Next page"
              title="Next page"
            >
              <ChevronRight size={14} />
            </button>
            <button 
              type="button"
              className="ls-page-btn ls-page-btn-icon" 
              onClick={() => !isLoading && onPageChange && onPageChange(totalPages)}
              disabled={pageIndex >= totalPages}
              aria-label="Last page"
              title="Last page"
            >
              <ChevronsRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Export Range & Filter Selection Modal */}
      <ExportOptionsModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onConfirm={handleModalExportConfirm}
        reportName={reportName}
        totalRecords={totalRecords}
        searchTerm={internalSearch}
        currentFromDate={activeExportParams?.fromDate || activeExportParams?.fromdate || activeExportParams?.date || activeExportParams?.scanTime}
        currentToDate={activeExportParams?.toDate || activeExportParams?.todate || activeExportParams?.date || activeExportParams?.scanTime}
        isExporting={isExporting}
      />

      {/* Floating Warning Toast Notification for 0 records */}
      {toastMessage && (
        <div className="vmm-floating-toast warning">
          <div className="vmm-toast-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div className="vmm-toast-content">
            <div className="vmm-toast-title">{toastMessage.title}</div>
            <div className="vmm-toast-message">{toastMessage.message}</div>
          </div>
          <button 
            type="button" 
            className="vmm-toast-close" 
            onClick={() => setToastMessage(null)}
          >
            ✕
          </button>
        </div>
      )}

    </div>
  );
}
