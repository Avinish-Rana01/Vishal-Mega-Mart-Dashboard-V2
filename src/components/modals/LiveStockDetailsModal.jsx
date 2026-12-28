import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Database, ScanLine, MinusCircle, ExternalLink } from 'lucide-react';
import DetailsModal from '../common/DetailsModal';
import { saveDashboardReturnPoint } from '../../utils/dashboardNavigationMemory';
import { useStreamingExport } from '../../hooks/useStreamingExport';
import { getActiveUserId } from '../../services/stockService';

function formatSyncDate(rawDate) {
  if (!rawDate) return '-';
  const str = String(rawDate).trim();
  if (!str) return '-';
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseNumeric(val) {
  if (val === null || val === undefined || val === '') return 0;
  const num = Number(String(val).replace(/,/g, '').replace(/%/g, '').trim());
  return Number.isFinite(num) ? num : 0;
}

function formatIndianNumber(val) {
  return parseNumeric(val).toLocaleString('en-IN');
}

function getCoverageColor(pct) {
  if (pct >= 70) return '#10B981';
  if (pct >= 50) return '#f59e0b';
  return '#EF5350';
}

export default function LiveStockDetailsModal({ data = [], onClose }) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState('RFID_STOCK');
  const [sortDirection, setSortDirection] = useState('desc');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const {
    isExporting: isFullExporting,
    progressPercent: fullExportProgress,
    startExport: startFullExport,
    cancelExport: cancelFullExport
  } = useStreamingExport();

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const normalizedRows = useMemo(() => {
    if (!Array.isArray(data)) return [];
    return data.map((row) => {
      const sapQty = parseNumeric(row.SAP_STOCK);
      const rfidQty = parseNumeric(row.RFID_STOCK);
      const diffQty = row.DIFFERENCE !== undefined && row.DIFFERENCE !== null
        ? parseNumeric(row.DIFFERENCE)
        : sapQty - rfidQty;
      const coverage = row.PERCENTAGE !== undefined && row.PERCENTAGE !== null
        ? parseNumeric(row.PERCENTAGE)
        : (sapQty > 0 ? (rfidQty / sapQty) * 100 : 0);
      const syncDate = formatSyncDate(
        row.DATE || row.Date || row.stockDate || row.STOCK_DATE || row.syncDate
      );

      return {
        STORE_CODE: String(row.STORE_CODE || '').trim(),
        STORE_NAME: String(row.STORE_NAME || row.STORE_CODE || '').trim(),
        SAP_STOCK: sapQty,
        RFID_STOCK: rfidQty,
        DIFFERENCE: diffQty,
        DATE: syncDate,
        PERCENTAGE: Number(coverage.toFixed(2))
      };
    });
  }, [data]);

  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return normalizedRows;
    return normalizedRows.filter((row) =>
      row.STORE_CODE.toLowerCase().includes(term) ||
      row.STORE_NAME.toLowerCase().includes(term) ||
      row.DATE.toLowerCase().includes(term)
    );
  }, [normalizedRows, searchTerm]);

  const sortedRows = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredRows;
    const dir = sortDirection === 'asc' ? 1 : -1;

    return [...filteredRows].sort((a, b) => {
      switch (sortColumn) {
        case 'SAP_STOCK':
        case 'RFID_STOCK':
        case 'DIFFERENCE':
        case 'PERCENTAGE':
          return (a[sortColumn] - b[sortColumn]) * dir;
        case 'DATE': {
          const aTime = a.DATE && a.DATE !== '-' ? new Date(a.DATE).getTime() : 0;
          const bTime = b.DATE && b.DATE !== '-' ? new Date(b.DATE).getTime() : 0;
          if (aTime !== bTime) return (aTime - bTime) * dir;
          return a.STORE_CODE.localeCompare(b.STORE_CODE, undefined, { numeric: true });
        }
        case 'STORE_NAME':
          return a.STORE_NAME.localeCompare(b.STORE_NAME, undefined, { numeric: true }) * dir;
        case 'STORE_CODE':
        default:
          return a.STORE_CODE.localeCompare(b.STORE_CODE, undefined, { numeric: true }) * dir;
      }
    });
  }, [filteredRows, sortColumn, sortDirection]);

  const paginatedRows = useMemo(() => {
    const start = (pageIndex - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, pageIndex, pageSize]);

  const summaryCards = useMemo(() => {
    const totalSap = filteredRows.reduce((sum, r) => sum + r.SAP_STOCK, 0);
    const totalRfid = filteredRows.reduce((sum, r) => sum + r.RFID_STOCK, 0);
    const totalDiff = filteredRows.reduce((sum, r) => sum + r.DIFFERENCE, 0);

    return [
      {
        title: 'NO OF STORES',
        value: formatIndianNumber(filteredRows.length),
        waveColor: ['#f0abfc', '#d946ef'],
        icon: <Store size={18} />
      },
      {
        title: 'SAP STOCK',
        value: formatIndianNumber(totalSap),
        waveColor: ['#bef264', '#65a30d'],
        icon: <Database size={18} />
      },
      {
        title: 'RFID STOCK',
        value: formatIndianNumber(totalRfid),
        waveColor: ['#a5b4fc', '#6366f1'],
        icon: <ScanLine size={18} />
      },
      {
        title: 'DIFFERENCE',
        value: formatIndianNumber(totalDiff),
        waveColor: ['#5eead4', '#0d9488'],
        icon: <MinusCircle size={18} />
      }
    ];
  }, [filteredRows]);

  const handleOpenStoreReport = (row) => {
    if (!row?.STORE_CODE) return;
    saveDashboardReturnPoint('live_stock');
    onClose?.();
    navigate('/reports/live-stock', {
      state: {
        store: row.STORE_CODE,
        date: row.DATE && row.DATE !== '-' ? row.DATE : new Date().toISOString().split('T')[0]
      }
    });
  };

  const columns = useMemo(() => [
    {
      key: 'STORE_CODE',
      sortKey: 'STORE_CODE',
      label: 'STORE CODE',
      align: 'center',
      sortable: true,
      render: (val, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenStoreReport(row);
          }}
          title={`View Live Stock report for ${val}`}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#1e3a8a',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            textDecoration: 'none',
            fontSize: 'inherit'
          }}
        >
          <span>{val}</span>
          <ExternalLink size={11} style={{ display: 'inline', flexShrink: 0, opacity: 0.78 }} />
        </button>
      )
    },
    {
      key: 'STORE_NAME',
      sortKey: 'STORE_NAME',
      label: 'STORE NAME',
      align: 'center',
      sortable: true
    },
    {
      key: 'SAP_STOCK',
      sortKey: 'SAP_STOCK',
      label: 'SAP STOCK QTY',
      align: 'center',
      sortable: true,
      render: (val, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenStoreReport(row);
          }}
          title={`View Live Stock report for ${row.STORE_CODE}`}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#10B981',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            textDecoration: 'none',
            fontSize: 'inherit'
          }}
        >
          <span>{formatIndianNumber(val)}</span>
          <ExternalLink size={11} style={{ display: 'inline', flexShrink: 0, opacity: 0.78 }} />
        </button>
      )
    },
    {
      key: 'RFID_STOCK',
      sortKey: 'RFID_STOCK',
      label: 'RFID STOCK QTY',
      align: 'center',
      sortable: true,
      render: (val, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenStoreReport(row);
          }}
          title={`View Live Stock report for ${row.STORE_CODE}`}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#10B981',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            textDecoration: 'none',
            fontSize: 'inherit'
          }}
        >
          <span>{formatIndianNumber(val)}</span>
          <ExternalLink size={11} style={{ display: 'inline', flexShrink: 0, opacity: 0.78 }} />
        </button>
      )
    },
    {
      key: 'DIFFERENCE',
      sortKey: 'DIFFERENCE',
      label: 'DIFFERENCE QTY',
      align: 'center',
      sortable: true,
      render: (val, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenStoreReport(row);
          }}
          title={`View Live Stock report for ${row.STORE_CODE}`}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#10B981',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            textDecoration: 'none',
            fontSize: 'inherit'
          }}
        >
          <span>{formatIndianNumber(val)}</span>
          <ExternalLink size={11} style={{ display: 'inline', flexShrink: 0, opacity: 0.78 }} />
        </button>
      )
    },
    {
      key: 'DATE',
      sortKey: 'DATE',
      label: 'SYNC DATE',
      align: 'center',
      sortable: true
    },
    {
      key: 'PERCENTAGE',
      sortKey: 'PERCENTAGE',
      label: 'COVERAGE(%)',
      align: 'center',
      sortable: true,
      render: (val) => {
        const pct = parseNumeric(val);
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: '62px',
              padding: '3px 10px',
              borderRadius: '999px',
              backgroundColor: getCoverageColor(pct),
              color: '#ffffff',
              fontSize: '11.5px',
              fontWeight: 700,
              lineHeight: 1.2
            }}
          >
            {pct.toFixed(2)}%
          </span>
        );
      }
    }
  ], []);

  const handleSortChange = (colKey, nextDir) => {
    setSortColumn(colKey || null);
    setSortDirection(nextDir || null);
    setPageIndex(1);
  };

  const latestSyncDate = useMemo(() => {
    let latest = '';
    for (const row of normalizedRows) {
      if (row.DATE && row.DATE !== '-' && row.DATE > latest) {
        latest = row.DATE;
      }
    }
    return latest || new Date().toISOString().split('T')[0];
  }, [normalizedRows]);

  const handleFullSapExport = () => {
    const params = new URLSearchParams({
      reportName: 'LIVE_STOCK_ALL_STORES_EXPORT',
      format: 'xlsx',
      fromDate: latestSyncDate,
      toDate: latestSyncDate
    });
    const activeUid = getActiveUserId();
    if (activeUid) {
      params.append('userId', String(activeUid));
    }
    const apiBase = import.meta.env.VITE_API_BASE_URL || '';
    const downloadUrl = `${apiBase}/api/reports/export?${params.toString()}`;
    startFullExport({
      downloadUrl,
      fileName: `Live_Stock_All_Stores_SAP_${latestSyncDate}.xlsx`
    });
  };

  const fullExportButton = isFullExporting ? (
    <div className="ls-export-progress-container" title="Exporting All Stores SAP Stock (.xlsx)">
      <div className="ls-export-progress-track">
        <div
          className={`ls-export-progress-bar ${fullExportProgress > 0 ? '' : 'indeterminate'}`}
          style={{ width: `${Math.max(5, fullExportProgress)}%` }}
        />
      </div>
      <div className="ls-export-progress-label">
        <span>{fullExportProgress > 0 && fullExportProgress < 100 ? `SAP Export: ${fullExportProgress}%` : 'Exporting SAP...'}</span>
        <button
          type="button"
          className="ls-export-cancel-btn"
          onClick={cancelFullExport}
          title="Cancel Export"
        >
          ✕
        </button>
      </div>
    </div>
  ) : (
    <button
      type="button"
      className="ls-export-btn"
      onClick={handleFullSapExport}
      disabled={normalizedRows.length === 0}
      style={{
        background: '#3B82F6',
        border: 'none',
        boxShadow: '0 2px 6px rgba(59, 130, 246, 0.25)'
      }}
      title="Stream detailed article-level SAP stock Excel for all your authorized stores"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px', verticalAlign: 'text-bottom' }}>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      Export All SAP Stock
    </button>
  );

  return (
    <DetailsModal
      title="LIVE STOCK DETAILS"
      onClose={onClose}
      summaryCards={summaryCards}
      tableColumns={columns}
      tableData={paginatedRows}
      exportData={sortedRows}
      totalRecords={sortedRows.length}
      isLoading={false}
      pageIndex={pageIndex}
      onPageChange={setPageIndex}
      pageSize={pageSize}
      onPageSizeChange={(nextSize) => {
        setPageSize(nextSize);
        setPageIndex(1);
      }}
      onSearch={(term) => {
        setSearchTerm(term);
        setPageIndex(1);
      }}
      searchValue={searchTerm}
      searchPlaceholder="Search Records"
      onSortChange={handleSortChange}
      sortColumn={sortColumn}
      sortDirection={sortDirection}
      exportFileName="Live_Stock_All_Stores.xlsx"
      directExport={true}
      extraToolbarActions={fullExportButton}
    />
  );
}
