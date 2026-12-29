import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Database, ScanLine, MinusCircle, ExternalLink } from 'lucide-react';
import DetailsModal from '../common/DetailsModal';
import { saveDashboardReturnPoint } from '../../utils/dashboardNavigationMemory';
import { useStreamingExport } from '../../hooks/useStreamingExport';
import { getActiveUserId } from '../../services/stockService';

function parseNumeric(val) {
  if (val === null || val === undefined || val === '') return 0;
  const num = Number(String(val).replace(/,/g, '').replace(/%/g, '').trim());
  return Number.isFinite(num) ? num : 0;
}

function formatIndianNumber(val) {
  return parseNumeric(val).toLocaleString('en-IN');
}

function formatAuditType(rawType) {
  if (!rawType) return '—';
  const t = String(rawType).trim().toUpperCase();
  if (t === 'TA') return 'Article Level';
  if (t === 'MC') return 'MC Level';
  return String(rawType).trim();
}

function getAccuracyColor(pct) {
  if (pct >= 95) return '#10B981';
  if (pct >= 80) return '#f59e0b';
  return '#EF5350';
}

export default function CycleCountDetailsModal({ data = [], onClose, onRefClick, isSubModalOpen = false }) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState('DATE');
  const [sortDirection, setSortDirection] = useState('desc');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const {
    isExporting: isFullExporting,
    progressPercent: fullExportProgress,
    startExport: startFullExport,
    cancelExport: cancelFullExport
  } = useStreamingExport();

  // Close modal on Escape key (only when no child modal is open on top)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubModalOpen) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isSubModalOpen]);

  const normalizedRows = useMemo(() => {
    if (!Array.isArray(data)) return [];
    return data.map((row) => {
      const systemStock = parseNumeric(row.SYSTEM_STOCK);
      const scannedQty = parseNumeric(row.SCANNED_QTY);
      const netDiff = row.NET_DIFFERENCE !== undefined && row.NET_DIFFERENCE !== null
        ? parseNumeric(row.NET_DIFFERENCE)
        : scannedQty - systemStock;
      const accuracy = systemStock > 0
        ? Math.min(100, (scannedQty / systemStock) * 100)
        : (scannedQty === 0 ? 100 : 0);

      return {
        rawRow: row,
        STORE_CODE: String(row.STORE_CODE || '').trim(),
        STORE_NAME: String(row.STORE_NAME || row.STORE_CODE || '').trim(),
        CYCLE_COUNT_TYPE: formatAuditType(row.CYCLE_COUNT_TYPE),
        REF_NO: String(row.REF_NO || '').trim(),
        DATE: String(row.DATE || '').trim(),
        formattedDate: row.formattedDate || row.DATE || '—',
        Start_DateTime: row.Start_DateTime || '—',
        END_DateTime: row.END_DateTime || '—',
        rawDuration: row.rawDuration || row.Time_Taken || '—',
        durationMins: row.durationMins !== null && row.durationMins !== undefined ? Number(row.durationMins) : null,
        NO_OF_ARTICLES: parseNumeric(row.NO_OF_ARTICLES),
        SYSTEM_STOCK: systemStock,
        SCANNED_QTY: scannedQty,
        NET_DIFFERENCE: netDiff,
        SHORT_QTY: Math.abs(parseNumeric(row.SHORT_QTY)),
        EXCESS_QTY: parseNumeric(row.EXCESS_QTY),
        ACCURACY: Number(accuracy.toFixed(2))
      };
    });
  }, [data]);

  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return normalizedRows;
    return normalizedRows.filter((row) =>
      row.STORE_CODE.toLowerCase().includes(term) ||
      row.STORE_NAME.toLowerCase().includes(term) ||
      row.REF_NO.toLowerCase().includes(term) ||
      row.CYCLE_COUNT_TYPE.toLowerCase().includes(term) ||
      row.DATE.toLowerCase().includes(term) ||
      row.formattedDate.toLowerCase().includes(term)
    );
  }, [normalizedRows, searchTerm]);

  const sortedRows = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredRows;
    const dir = sortDirection === 'asc' ? 1 : -1;

    return [...filteredRows].sort((a, b) => {
      switch (sortColumn) {
        case 'NO_OF_ARTICLES':
        case 'SYSTEM_STOCK':
        case 'SCANNED_QTY':
        case 'NET_DIFFERENCE':
        case 'SHORT_QTY':
        case 'EXCESS_QTY':
        case 'ACCURACY':
          return (a[sortColumn] - b[sortColumn]) * dir;
        case 'durationMins': {
          const aVal = a.durationMins !== null ? a.durationMins : (dir === 1 ? Infinity : -Infinity);
          const bVal = b.durationMins !== null ? b.durationMins : (dir === 1 ? Infinity : -Infinity);
          return (aVal - bVal) * dir;
        }
        case 'DATE': {
          const aTime = a.DATE ? new Date(`${a.DATE}T${a.END_DateTime !== '—' ? a.END_DateTime : '00:00:00'}`).getTime() : 0;
          const bTime = b.DATE ? new Date(`${b.DATE}T${b.END_DateTime !== '—' ? b.END_DateTime : '00:00:00'}`).getTime() : 0;
          const validA = Number.isNaN(aTime) ? 0 : aTime;
          const validB = Number.isNaN(bTime) ? 0 : bTime;
          if (validA !== validB) return (validA - validB) * dir;
          return a.STORE_CODE.localeCompare(b.STORE_CODE, undefined, { numeric: true });
        }
        case 'STORE_NAME':
        case 'CYCLE_COUNT_TYPE':
        case 'REF_NO':
        case 'Start_DateTime':
        case 'END_DateTime':
          return String(a[sortColumn] || '').localeCompare(String(b[sortColumn] || ''), undefined, { numeric: true }) * dir;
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
    const totalSystem = filteredRows.reduce((sum, r) => sum + r.SYSTEM_STOCK, 0);
    const totalScanned = filteredRows.reduce((sum, r) => sum + r.SCANNED_QTY, 0);
    const totalNet = filteredRows.reduce((sum, r) => sum + r.NET_DIFFERENCE, 0);

    return [
      {
        title: 'NO OF AUDITS',
        value: formatIndianNumber(filteredRows.length),
        waveColor: ['#f0abfc', '#d946ef'],
        icon: <ClipboardList size={18} />
      },
      {
        title: 'SYSTEM STOCK',
        value: formatIndianNumber(totalSystem),
        waveColor: ['#bef264', '#65a30d'],
        icon: <Database size={18} />
      },
      {
        title: 'SCANNED QTY',
        value: formatIndianNumber(totalScanned),
        waveColor: ['#a5b4fc', '#6366f1'],
        icon: <ScanLine size={18} />
      },
      {
        title: 'NET DIFFERENCE',
        value: `${totalNet > 0 ? '+' : ''}${formatIndianNumber(totalNet)}`,
        waveColor: ['#5eead4', '#0d9488'],
        icon: <MinusCircle size={18} />
      }
    ];
  }, [filteredRows]);

  const handleOpenStoreReport = (row) => {
    if (!row?.STORE_CODE) return;
    saveDashboardReturnPoint('cycle_count');
    onClose?.();
    navigate('/reports/cycle-count', {
      state: {
        storeCode: row.STORE_CODE,
        date: row.DATE || new Date().toISOString().split('T')[0]
      }
    });
  };

  const renderLinkButton = (label, row, color = '#1e3a8a') => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handleOpenStoreReport(row);
      }}
      title={`View Cycle Count report for ${row.STORE_CODE}`}
      style={{
        background: 'none',
        border: 'none',
        padding: 0,
        color,
        fontWeight: 600,
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        textDecoration: 'none',
        fontSize: 'inherit'
      }}
    >
      <span>{label}</span>
      <ExternalLink size={11} style={{ display: 'inline', flexShrink: 0, opacity: 0.78 }} />
    </button>
  );

  const columns = useMemo(() => [
    {
      key: 'STORE_CODE',
      sortKey: 'STORE_CODE',
      label: 'STORE CODE',
      align: 'center',
      sortable: true,
      render: (val, row) => renderLinkButton(val || '—', row, '#1e3a8a')
    },
    {
      key: 'STORE_NAME',
      sortKey: 'STORE_NAME',
      label: 'STORE NAME',
      align: 'center',
      sortable: true
    },
    {
      key: 'CYCLE_COUNT_TYPE',
      sortKey: 'CYCLE_COUNT_TYPE',
      label: 'TYPE',
      align: 'center',
      sortable: true
    },
    {
      key: 'REF_NO',
      sortKey: 'REF_NO',
      label: 'REF NO',
      align: 'center',
      sortable: true,
      render: (val, row) => {
        const cleaned = String(val || '').trim();
        const isInvalidRef = !cleaned || ['na', 'n/a', '-', '—', 'null', 'undefined'].includes(cleaned.toLowerCase());
        if (isInvalidRef) {
          return (
            <span
              className="vmm-cursor-blocked"
              title="No reference number available"
              style={{
                color: '#94a3b8',
                fontWeight: 600,
                fontSize: 'inherit',
                userSelect: 'none'
              }}
            >
              {cleaned || 'N/A'}
            </span>
          );
        }
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onRefClick) {
                onRefClick(row.rawRow || row);
              }
            }}
            title={`View audit details & images for Ref ${cleaned}`}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: '#3B82F6',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              textDecoration: 'none',
              fontSize: 'inherit'
            }}
          >
            <span>{cleaned}</span>
            <ExternalLink size={11} style={{ display: 'inline', flexShrink: 0, opacity: 0.78 }} />
          </button>
        );
      }
    },
    {
      key: 'DATE',
      sortKey: 'DATE',
      label: 'DATE',
      align: 'center',
      sortable: true,
      render: (val, row) => row.formattedDate || val || '—'
    },
    {
      key: 'Start_DateTime',
      sortKey: 'Start_DateTime',
      label: 'START TIME',
      align: 'center',
      sortable: true
    },
    {
      key: 'END_DateTime',
      sortKey: 'END_DateTime',
      label: 'END TIME',
      align: 'center',
      sortable: true
    },
    {
      key: 'rawDuration',
      sortKey: 'durationMins',
      label: 'DURATION',
      align: 'center',
      sortable: true
    },
    {
      key: 'NO_OF_ARTICLES',
      sortKey: 'NO_OF_ARTICLES',
      label: 'ARTICLES',
      align: 'center',
      sortable: true,
      render: (val) => formatIndianNumber(val)
    },
    {
      key: 'SYSTEM_STOCK',
      sortKey: 'SYSTEM_STOCK',
      label: 'SYSTEM STOCK',
      align: 'center',
      sortable: true,
      render: (val) => formatIndianNumber(val)
    },
    {
      key: 'SCANNED_QTY',
      sortKey: 'SCANNED_QTY',
      label: 'SCANNED QTY',
      align: 'center',
      sortable: true,
      render: (val) => formatIndianNumber(val)
    },
    {
      key: 'NET_DIFFERENCE',
      sortKey: 'NET_DIFFERENCE',
      label: 'NET DIFF',
      align: 'center',
      sortable: true,
      render: (val) => {
        const num = parseNumeric(val);
        const color = num > 0 ? '#10B981' : num < 0 ? '#EF5350' : '#64748b';
        return (
          <span style={{ color, fontWeight: 700 }}>
            {num > 0 ? '+' : ''}{formatIndianNumber(num)}
          </span>
        );
      }
    },
    {
      key: 'SHORT_QTY',
      sortKey: 'SHORT_QTY',
      label: 'SHORT QTY',
      align: 'center',
      sortable: true,
      render: (val) => (
        <span style={{ color: '#EF5350', fontWeight: 600 }}>
          {formatIndianNumber(val)}
        </span>
      )
    },
    {
      key: 'EXCESS_QTY',
      sortKey: 'EXCESS_QTY',
      label: 'EXCESS QTY',
      align: 'center',
      sortable: true,
      render: (val) => (
        <span style={{ color: '#10B981', fontWeight: 600 }}>
          {formatIndianNumber(val)}
        </span>
      )
    },
    {
      key: 'ACCURACY',
      sortKey: 'ACCURACY',
      label: 'ACCURACY(%)',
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
              backgroundColor: getAccuracyColor(pct),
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
  ], [onRefClick]);

  const handleSortChange = (colKey, nextDir) => {
    setSortColumn(colKey || null);
    setSortDirection(nextDir || null);
    setPageIndex(1);
  };

  const handleFullCycleCountExport = () => {
    const params = new URLSearchParams({
      reportName: 'EXPORT_CYCLE_COUNT_ALLDATA',
      format: 'xlsx'
    });
    const activeUid = getActiveUserId();
    if (activeUid) {
      params.append('userId', String(activeUid));
    }
    const apiBase = import.meta.env.VITE_API_BASE_URL || '';
    const downloadUrl = `${apiBase}/api/reports/export?${params.toString()}`;
    const today = new Date().toISOString().split('T')[0];
    startFullExport({
      downloadUrl,
      fileName: `Cycle_Count_All_Data_${today}.xlsx`
    });
  };

  const fullExportButton = isFullExporting ? (
    <div className="ls-export-progress-container" title="Exporting All Stores Cycle Count Data (.xlsx)">
      <div className="ls-export-progress-track">
        <div
          className={`ls-export-progress-bar ${fullExportProgress > 0 ? '' : 'indeterminate'}`}
          style={{ width: `${Math.max(5, fullExportProgress)}%` }}
        />
      </div>
      <div className="ls-export-progress-label">
        <span>{fullExportProgress > 0 && fullExportProgress < 100 ? `Exporting: ${fullExportProgress}%` : 'Exporting...'}</span>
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
      onClick={handleFullCycleCountExport}
      disabled={normalizedRows.length === 0}
      style={{
        background: '#3B82F6',
        border: 'none',
        boxShadow: '0 2px 6px rgba(59, 130, 246, 0.25)'
      }}
      title="Stream detailed latest cycle count Excel for all your authorized stores"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px', verticalAlign: 'text-bottom' }}>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      Export All Cycle Count
    </button>
  );

  return (
    <DetailsModal
      title="CYCLE COUNT DETAILS"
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
      exportFileName="Cycle_Count_All_Stores.xlsx"
      directExport={true}
      extraToolbarActions={fullExportButton}
    />
  );
}
