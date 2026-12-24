import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Building2, Store, Clock, AlertTriangle, ExternalLink } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import ReportDataTableCard from '../../components/common/ReportDataTableCard';
import SearchableDropdown from '../../components/common/SearchableDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import CurvedCard from '../../components/common/CurvedCard';
import ReportStatsHeader from '../../components/common/ReportStatsHeader';
import { ClearButton, SearchButton } from '../../components/common/ReportActionButton';
import { getReportStores, getStoreGrcReport } from '../../services/stockService';
import './common-reports.css';

export default function StoreGrcReportPage() {
  const location = useLocation();
  const navigate = useNavigate();

  // Helper to format date without timezone shift
  const formatDate = (date) => {
    const offset = date.getTimezoneOffset();
    const adjustedDate = new Date(date.getTime() - (offset * 60 * 1000));
    return adjustedDate.toISOString().split('T')[0];
  };

  /** Resolve initial fromDate/toDate from navigation state (explicit range or 7 days ending at rowDate). */
  const resolveDateRangeFromState = (navState) => {
    if (navState?.fromDate && navState?.toDate) {
      return {
        fromDate: String(navState.fromDate).split('T')[0].split(' ')[0],
        toDate: String(navState.toDate).split('T')[0].split(' ')[0]
      };
    }

    const rowDate = navState?.rowDate;
    if (rowDate) {
      // The API might send "2026-07-19 12:00 AM Sunday". Extract just the date part.
      const dateOnlyStr = String(rowDate).split(' ')[0];
      let passedDate = new Date(dateOnlyStr);

      // If it failed to parse natively, try to parse DD-MM-YYYY or DD-MMM-YYYY manually
      if (isNaN(passedDate)) {
        const parts = dateOnlyStr.split(/[-/]/);
        if (parts.length >= 3 && parts[0].length === 2 && parts[2].length === 4) {
          let monthStr = parts[1];
          if (isNaN(monthStr)) {
            const mNames = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
            monthStr = mNames[monthStr.toLowerCase()] || '01';
          }
          passedDate = new Date(`${parts[2]}-${monthStr}-${parts[0]}`);
        }
      }

      if (!isNaN(passedDate)) {
        const lastWeek = new Date(passedDate);
        lastWeek.setDate(lastWeek.getDate() - 7);
        return {
          fromDate: formatDate(lastWeek),
          toDate: formatDate(passedDate)
        };
      }
    }

    const today = new Date();
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);
    return {
      fromDate: formatDate(lastWeek),
      toDate: formatDate(today)
    };
  };

  const { fromDate: defaultFromDate, toDate: defaultToDate } = resolveDateRangeFromState(location.state);
  const { store: initialStore = 'HD44' } = location.state || {};

  const [selectedStore, setSelectedStore] = useState(initialStore);
  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [storeOptions, setStoreOptions] = useState([]);

  // Decoupled search filters actually sent to API
  const [appliedFilters, setAppliedFilters] = useState({
    storeCode: initialStore,
    fromDate: defaultFromDate,
    toDate: defaultToDate
  });
  
  const [tableData, setTableData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reportSummary, setReportSummary] = useState(null);

  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [sortColumn, setSortColumn] = useState('GRC_DATE');
  const [sortDirection, setSortDirection] = useState('DESC');

  // Sync filters when navigating into Store GRC Report with updated location.state
  useEffect(() => {
    if (location.state) {
      const nextStore = location.state.store || 'HD44';
      const nextRange = resolveDateRangeFromState(location.state);
      setSelectedStore(nextStore);
      setFromDate(nextRange.fromDate);
      setToDate(nextRange.toDate);
      setPageIndex(1);
      setAppliedFilters({
        storeCode: nextStore,
        fromDate: nextRange.fromDate,
        toDate: nextRange.toDate
      });
    }
  }, [location.state]);

  const exportFilters = useMemo(() => ({
    storeCode: appliedFilters.storeCode,
    fromDate: appliedFilters.fromDate,
    toDate: appliedFilters.toDate,
    sortColumn,
    sortDirection
  }), [appliedFilters, sortColumn, sortDirection]);

  const handleSearch = () => {
    setPageIndex(1);
    setAppliedFilters({
      storeCode: selectedStore,
      fromDate,
      toDate
    });
  };

  const handleClear = () => {
    setSelectedStore(initialStore);
    setFromDate(defaultFromDate);
    setToDate(defaultToDate);
    setSortColumn('GRC_DATE');
    setSortDirection('DESC');
    setPageIndex(1);
    setAppliedFilters({
      storeCode: initialStore,
      fromDate: defaultFromDate,
      toDate: defaultToDate
    });
  };

  // Vibrant gradient pairs matching Store Sale Report design
  const cardGradients = useMemo(() => [
    ['#86efac', '#22c55e'], // Green: WH VALIDATED QTY
    ['#c084fc', '#9333ea'], // Purple: STORE VALIDATED QTY
    ['#fcd34d', '#ea580c'], // Orange: PENDING FOR VALIDATION
    ['#f472b6', '#db2777']  // Pink: WRONG HU QTY
  ], []);

  // Fetch Store Dropdown Options
  useEffect(() => {
    const controller = new AbortController();
    const fetchStores = async () => {
      try {
        const data = await getReportStores(controller.signal);
        setStoreOptions(data);
      } catch (err) {
        if (err.name !== 'AbortError') console.error("Failed to fetch stores", err);
      }
    };
    fetchStores();
    return () => controller.abort();
  }, []);

  // Fetch Report Data
  useEffect(() => {
    const controller = new AbortController();
    const fetchReport = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await getStoreGrcReport(appliedFilters.storeCode, appliedFilters.fromDate, appliedFilters.toDate, pageIndex, pageSize, sortColumn, sortDirection, controller.signal);
        
        if (controller.signal.aborted) return;
        
        const mappedData = (result.items || []).map((item) => ({
          srNo: item.RowNumber || item.SR_NO || item.srNo,
          date: (item.GRC_DATE || item.DATE) ? (item.GRC_DATE || item.DATE).split('T')[0] : '',
          whValidatedQty: item.HU_VALIDATED_QTY,
          storeValidatedQty: item.HHT_VALIDATE_QTY,
          pendingQty: item.STORE_PENDING_QTY,
          wrongHuQty: item.HU_WRONG_QTY
        }));
        
        setTableData(mappedData);
        setTotalRecords(result.summary?.totalCount || result.totalRecords || 0);

        if (result.summary) {
          // Calculate pending if not provided directly in summary
          const received = result.summary.huReceivedQty || 0;
          const hhtValidated = result.summary.hhtValidateQty || 0;
          const pending = received - hhtValidated;

          setReportSummary({
            whValidatedQty: result.summary.whValidatedQty,
            storeValidatedQty: result.summary.hhtValidateQty,
            pendingQty: pending,
            wrongHuQty: result.summary.wrongHuQty,
            storeName: result.summary.storeName || (result.items && result.items.length > 0 ? result.items[0].STORE_NAME : null)
          });
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error("Error fetching store GRC report:", err);
          setError("Unable to load report data.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    fetchReport();
    return () => controller.abort();
  }, [appliedFilters, pageIndex, pageSize, sortColumn, sortDirection]);

  const getSelectedStoreName = () => {
    if (reportSummary?.storeName) return reportSummary.storeName;
    if (!selectedStore) return 'None';
    const options = Array.isArray(storeOptions) ? storeOptions : [];
    const opt = options.find(o => o?.STORE === selectedStore || o?.value === selectedStore);
    return opt?.STORE_NAME || opt?.label || selectedStore;
  };

  const navigateToGrcDetails = (fromDateVal, toDateVal, status) => {
    const storeCode = appliedFilters.storeCode || selectedStore;
    if (!storeCode) return;

    navigate('/reports/grc', {
      state: {
        store: storeCode,
        fromDate: fromDateVal,
        toDate: toDateVal,
        grcStatus: String(status),
        summaryStore: storeCode,
        summaryFromDate: appliedFilters.fromDate,
        summaryToDate: appliedFilters.toDate
      }
    });
  };

  const handleCellClick = (row, status) => {
    const dateOnly = row?.date ? String(row.date).split('T')[0].split(' ')[0] : appliedFilters.fromDate;
    navigateToGrcDetails(dateOnly, dateOnly, status);
  };

  const handleSummaryCardClick = (status) => {
    navigateToGrcDetails(appliedFilters.fromDate, appliedFilters.toDate, status);
  };

  const createCellRenderer = (status, titleText, colorStyle = {}) => (val, row) => {
    const displayVal = typeof val === 'number' ? val.toLocaleString('en-IN') : (val ?? 0);
    return (
      <span
        className="vmm-link-num"
        style={{ cursor: 'pointer', ...colorStyle }}
        onClick={(e) => {
          e.stopPropagation();
          handleCellClick(row, status);
        }}
        title={`Click to view ${titleText} in GRC Report (Status: ${status})`}
      >
        {displayVal}
        <ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
      </span>
    );
  };

  const columns = [
    { 
      key: 'srNo', 
      label: 'SR.NO', 
      sortable: false,
      render: (val, row, idx) => val || ((pageIndex - 1) * pageSize + idx + 1) 
    },
    { key: 'date', label: 'DATE', sortKey: 'GRC_DATE' },
    { 
      key: 'whValidatedQty', 
      label: 'WH VALIDATED QTY', 
      sortKey: 'HU_VALIDATED_QTY', 
      render: createCellRenderer('1', 'WH Validated HUs', { color: '#16a34a', fontWeight: 700 }) 
    },
    { 
      key: 'storeValidatedQty', 
      label: 'STORE VALIDATED QTY', 
      sortKey: 'HHT_VALIDATE_QTY', 
      render: createCellRenderer('2', 'Store Validated HUs', { color: '#9333ea', fontWeight: 700 }) 
    },
    { 
      key: 'pendingQty', 
      label: 'STORE PENDING FOR VALIDATION (QTY)', 
      sortKey: 'STORE_PENDING_QTY', 
      render: (val, row) => {
        const num = val ?? 0;
        return (
          <span
            className="vmm-link-num"
            style={{ 
              color: num > 0 ? '#d97706' : '#16a34a', 
              fontWeight: 700, 
              cursor: 'pointer' 
            }}
            onClick={(e) => {
              e.stopPropagation();
              handleCellClick(row, '3');
            }}
            title="Click to view Pending HUs in GRC Report (Status: 3)"
          >
            {typeof val === 'number' ? val.toLocaleString('en-IN') : val}
            <ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
          </span>
        );
      }
    },
    { 
      key: 'wrongHuQty', 
      label: 'WRONG HU QTY', 
      sortKey: 'HU_WRONG_QTY', 
      render: (val, row) => {
        const num = val ?? 0;
        return (
          <span
            className="vmm-link-num"
            style={{ 
              color: num > 0 ? '#dc2626' : '#16a34a', 
              fontWeight: 700, 
              cursor: 'pointer' 
            }}
            onClick={(e) => {
              e.stopPropagation();
              handleCellClick(row, '0');
            }}
            title="Click to view Wrong HUs in GRC Report (Status: 0)"
          >
            {typeof val === 'number' ? val.toLocaleString('en-IN') : val}
            <ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
          </span>
        );
      }
    }
  ];

  return (
    <AppLayout 
      headerProps={{
        breadcrumb: <>HOME - PAGES - REPORT - <span className="active">STORE GRC REPORT</span></>,
        showBackButton: true
      }}
    >
          {/* Search Card */}
          <div className="report-search-card">
            <div className="report-search-header">
              <span>NOTE : FIELDS MARKED WITH (*) ARE REQUIRED</span>
            </div>
            <div className="report-search-body report-search-body-grid">
              <div className="search-field">
                <label>Store Code *</label>
                <SearchableDropdown
                  value={selectedStore}
                  onChange={(val) => setSelectedStore(val)}
                  options={storeOptions}
                  placeholder="Select Store Code"
                />
              </div>
              <div className="search-field">
                <label>From Date *</label>
                <CustomDatePicker
                  value={fromDate}
                  onChange={(dateStr) => setFromDate(dateStr)}
                  placeholder="From Date"
                />
              </div>
              <div className="search-field">
                <label>To Date *</label>
                <CustomDatePicker
                  value={toDate}
                  onChange={(dateStr) => setToDate(dateStr)}
                  placeholder="To Date"
                />
              </div>
              <div className="search-buttons" style={{ alignSelf: 'flex-end', display: 'flex', gap: '10px' }}>
                <SearchButton onClick={handleSearch} disabled={isLoading} loading={isLoading} />
                <ClearButton onClick={handleClear} disabled={isLoading} />
              </div>
            </div>
          </div>

          {/* Selected Info Bar */}
          <ReportStatsHeader 
            storeName={getSelectedStoreName()}
            fromDate={appliedFilters.fromDate}
            toDate={appliedFilters.toDate}
          />

          {/* Curved Cards */}
          <div className="report-curved-cards grc-report-cards">
            <CurvedCard 
              title="WH VALIDATED QTY" 
              value={reportSummary?.whValidatedQty?.toLocaleString('en-IN') || '0'} 
              waveColor={cardGradients[0]}
              icon={<Building2 size={20} color="#ffffff" />}
              onClick={() => handleSummaryCardClick('1')}
            />

            <CurvedCard 
              title="STORE VALIDATED QTY" 
              value={reportSummary?.storeValidatedQty?.toLocaleString('en-IN') || '0'} 
              waveColor={cardGradients[1]}
              icon={<Store size={20} color="#ffffff" />}
              onClick={() => handleSummaryCardClick('2')}
            />

            <CurvedCard 
              title="PENDING FOR VALIDATION" 
              value={reportSummary?.pendingQty?.toLocaleString('en-IN') || '0'} 
              waveColor={cardGradients[2]}
              icon={<Clock size={20} color="#ffffff" />}
              onClick={() => handleSummaryCardClick('3')}
            />

            <CurvedCard 
              title="WRONG HU QTY" 
              value={reportSummary?.wrongHuQty?.toLocaleString('en-IN') || '0'} 
              waveColor={cardGradients[3]}
              icon={<AlertTriangle size={20} color="#ffffff" />}
              onClick={() => handleSummaryCardClick('0')}
            />
          </div>

          {/* Data Table */}
          <div className="report-table-wrapper">
            <ReportDataTableCard 
              columns={columns} 
              data={tableData} 
              isLoading={isLoading} 
              striped={true}
              pageIndex={pageIndex}
              onPageChange={setPageIndex}
              pageSize={pageSize}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setPageIndex(1);
              }}
              onSortChange={(col, dir) => {
                setSortColumn(col);
                setSortDirection(dir);
                setPageIndex(1);
              }}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              totalRecords={totalRecords}
              reportName="STORE_GRC_SUMMARY"
              exportFilters={exportFilters}
              exportFileName={`Store_GRC_Report_${appliedFilters.storeCode}_${appliedFilters.fromDate}_${appliedFilters.toDate}.xlsx`}
            />
          </div>
    </AppLayout>
  );
}
