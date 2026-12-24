import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RotateCcw, CheckCircle, MinusCircle, ExternalLink } from 'lucide-react';
import AppLayout from '../../components/layout/AppLayout';
import ReportDataTableCard from '../../components/common/ReportDataTableCard';
import SearchableDropdown from '../../components/common/SearchableDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import CurvedCard from '../../components/common/CurvedCard';
import ReportStatsHeader from '../../components/common/ReportStatsHeader';
import { SearchButton, ClearButton, BackButton } from '../../components/common/ReportActionButton';
import { getReturnDetails, getBindStores } from '../../services/stockService';
import { dateRenderer, numRenderer } from '../../utils/dashboardColumns';
import './common-reports.css';

export default function ReturnDetailsReportPage() {
  const location = useLocation();
  const { storeCode: initialStore, date: initialDate, fromDate: initialFromDate, toDate: initialToDate } = location.state || {};

  const { defaultFromDate, defaultToDate } = useMemo(() => {
    if (initialDate) return { defaultFromDate: initialDate, defaultToDate: initialDate };
    if (initialFromDate && initialToDate) return { defaultFromDate: initialFromDate, defaultToDate: initialToDate };

    const today = new Date();
    const past = new Date();
    past.setDate(today.getDate() - 7);

    const formatDate = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    return { defaultFromDate: formatDate(past), defaultToDate: formatDate(today) };
  }, [initialDate, initialFromDate, initialToDate]);

  const [selectedStore, setSelectedStore] = useState(initialStore || '');
  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [storeOptions, setStoreOptions] = useState([]);

  // Applied Filters State (only updated on Search / Mount / Clear)
  const [appliedFilters, setAppliedFilters] = useState({
    storeCode: initialStore || '',
    fromDate: defaultFromDate,
    toDate: defaultToDate
  });
  
  const navigate = useNavigate();
  
  const [reportData, setReportData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [sortColumn, setSortColumn] = useState('DATE');
  const [sortDirection, setSortDirection] = useState('asc');

  // Totals
  const [totals, setTotals] = useState({
    returnQty: 0,
    encodeQty: 0,
    differenceQty: 0
  });

  const exportFilters = useMemo(() => ({
    storeCode: appliedFilters.storeCode,
    fromDate: appliedFilters.fromDate,
    toDate: appliedFilters.toDate,
    sortColumn,
    sortDirection
  }), [appliedFilters, sortColumn, sortDirection]);

  // Fetch Store Dropdown Options
  useEffect(() => {
    const controller = new AbortController();
    const fetchStores = async () => {
      try {
        const data = await getBindStores(fromDate, toDate, controller.signal);
        setStoreOptions(Array.isArray(data) ? data : (data?.stores || data?.Stores || []));
      } catch (err) {
        if (err.name !== 'AbortError') console.error("Failed to fetch stores", err);
      }
    };
    fetchStores();
    return () => controller.abort();
  }, [fromDate, toDate]);

  // Fetch Report Data
  const fetchReportData = async (signal) => {
    setIsLoading(true);
    setReportData([]);
    setError(null);
    try {
      const result = await getReturnDetails(
        appliedFilters.storeCode, 
        appliedFilters.fromDate, 
        appliedFilters.toDate, 
        pageIndex, 
        pageSize, 
        sortColumn || 'DATE', 
        sortDirection || 'asc', 
        signal
      );
      setReportData(result?.data || result?.Data || []);
      setTotalRecords(result?.recordCount || result?.RecordCount || 0);
      setTotals({
        returnQty: result?.returnQty ?? result?.ReturnQty ?? 0,
        encodeQty: result?.encodeQty ?? result?.EncodeQty ?? 0,
        differenceQty: result?.differenceQty ?? result?.DifferenceQty ?? 0
      });
    } catch (err) {
      if (err.name !== 'AbortError' && err.message !== 'canceled' && err.code !== 'ERR_CANCELED') {
        setError(err.message || 'Failed to fetch return details data.');
        setReportData([]);
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchReportData(controller.signal);
    return () => controller.abort();
  }, [pageIndex, pageSize, appliedFilters, sortColumn, sortDirection]);

  const handleSearch = () => {
    setAppliedFilters({
      storeCode: selectedStore,
      fromDate,
      toDate
    });
    setPageIndex(1);
  };

  const handleClear = () => {
    setSelectedStore(initialStore || '');
    setFromDate(defaultFromDate);
    setToDate(defaultToDate);
    setSortColumn('DATE');
    setSortDirection('asc');
    setAppliedFilters({
      storeCode: initialStore || '',
      fromDate: defaultFromDate,
      toDate: defaultToDate
    });
    setPageIndex(1);
  };

  const handleNavigateToRecon = (row) => {
    let rowDate = '';
    if (row && (row.DATE || row.BILL_DATE)) {
      rowDate = String(row.DATE || row.BILL_DATE).split('T')[0];
    }
    
    navigate('/reports/return-reconciliation', {
      state: {
        storeCode: appliedFilters.storeCode,
        date: rowDate
      }
    });
  };

  const columns = [
    { key: 'SR_NO', label: 'SR.NO', sortable: false, render: (val, row, idx) => ((pageIndex - 1) * pageSize) + idx + 1 },
    { key: 'DATE', label: 'DATE', sortKey: 'DATE', render: (val, row) => dateRenderer(val || row.BILL_DATE) },
    { key: 'RETURN_QTY', label: 'RETURN QTY', sortKey: 'RETURN QTY', render: (val, row) => (
        <span 
          className="report-link-action"
          onClick={() => handleNavigateToRecon(row)}
        >
          {Number((val ?? row.QTY) || 0).toLocaleString('en-IN')}
          <ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
        </span>
      )
    },
    { key: 'ENCODE_QTY', label: 'ENCODED VS RETURN (QTY)', sortKey: 'ENCODED VS RETURN (QTY)', render: (val, row) => (
        <span 
          className="report-link-action"
          onClick={() => handleNavigateToRecon(row)}
        >
          {Number((val ?? row.ENCODED_QTY) || 0).toLocaleString('en-IN')}
          <ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
        </span>
      )
    },
    { key: 'DIFFERENCE_QTY', label: 'PENDING QTY', sortKey: 'PENDING QTY', render: (val, row) => (
        <span 
          className="report-link-action-danger"
          onClick={() => handleNavigateToRecon(row)}
        >
          {Number((val ?? row.DIFF_QTY) || 0).toLocaleString('en-IN')}
          <ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
        </span>
      )
    }
  ];

  const getStoreName = () => {
    if (!selectedStore) return 'ALL STORES';
    const storeObj = storeOptions.find(s => s.id === selectedStore || s.text?.startsWith(selectedStore));
    if (storeObj) return storeObj.text;
    return selectedStore;
  };

  return (
    <AppLayout 
      headerProps={{
        breadcrumb: <>HOME - PAGES - REPORT - <span className="active">RETURN REPORT</span></>,
        showBackButton: true,
        onBackClick: () => navigate(-1)
      }}
    >
      <div className="report-search-card">
        <div className="report-search-header">
            <span>NOTE : FIELDS MARKED WITH (*) ARE REQUIRED</span>
          </div>
          <div className="report-search-body">
            <div className="search-field">
              <label>Store Code</label>
              <SearchableDropdown
                options={storeOptions}
                value={selectedStore}
                onChange={setSelectedStore}
                placeholder="All Stores"
              />
            </div>
            
            <div className="search-field">
              <label>From Date *</label>
              <CustomDatePicker value={fromDate} onChange={(val) => setFromDate(val)} />
            </div>

            <div className="search-field">
              <label>To Date</label>
              <CustomDatePicker value={toDate} onChange={(val) => setToDate(val)} />
            </div>

            <div className="search-buttons">
              <SearchButton
                onClick={handleSearch}
                disabled={isLoading}
                loading={isLoading}
              />
              <ClearButton onClick={handleClear} />
              <BackButton onClick={() => navigate(-1)} label="Back to Return Summary" />
            </div>
          </div>
        </div>

      {error && <div className="report-error-banner">{error}</div>}

      <ReportStatsHeader 
        storeName={appliedFilters.storeCode || 'ALL STORES'}
        fromDate={appliedFilters.fromDate}
        toDate={appliedFilters.toDate}
      />

      <div className="ds-kpi-row">
          <div className="ds-kpi-item">
            <CurvedCard
              title="RETURN QUANTITY"
              value={totals.returnQty.toLocaleString('en-IN')}
              waveColor={['#f472b6', '#db2777']}
              icon={<RotateCcw size={20} color="#ffffff" />}
            />
          </div>
          <div className="ds-kpi-item">
            <CurvedCard
              title="ENCODE QUANTITY"
              value={totals.encodeQty.toLocaleString('en-IN')}
              waveColor={['#7dd3fc', '#0284c7']}
              icon={<CheckCircle size={20} color="#ffffff" />}
            />
          </div>
          <div className="ds-kpi-item">
            <CurvedCard
              title="DIFFERENCE QUANTITY"
              value={totals.differenceQty.toLocaleString('en-IN')}
              waveColor={['#fcd34d', '#ea580c']}
              icon={<MinusCircle size={20} color="#ffffff" />}
            />
        </div>
      </div>

      <div className="report-table-wrapper">
        <ReportDataTableCard
          title="Return Details Data"
          columns={columns}
          data={reportData}
          totalRecords={totalRecords}
          pageIndex={pageIndex}
          pageSize={pageSize}
          reportName="RETURN_DETAILS"
          exportFilters={exportFilters}
          exportFileName={`Return_Details_${appliedFilters.storeCode || 'ALL'}_${appliedFilters.fromDate}_to_${appliedFilters.toDate}.xlsx`}
          onPageChange={setPageIndex}
          onPageSizeChange={setPageSize}
          isLoading={isLoading}
          onSortChange={(col, dir) => {
            setSortColumn(col);
            setSortDirection(dir);
            setPageIndex(1);
          }}
          sortColumn={sortColumn}
          sortDirection={sortDirection}
        />
      </div>
    </AppLayout>
  );
}

