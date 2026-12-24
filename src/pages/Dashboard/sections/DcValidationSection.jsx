import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './DcValidationSection.css';
import { useDcValidation } from '../../../hooks/useDashboardData';
import { saveDashboardReturnPoint } from '../../../utils/dashboardNavigationMemory';
import SectionHeader, { DateBadge } from '../../../components/common/SectionHeader';
import KpiCard2 from '../../../components/charts/KpiCard2';
import GroupedBarChart from '../../../components/charts/GroupedBarChart';
import DashboardDataGrid from '../../../components/charts/DashboardDataGrid';
import CustomDropdown from '../../../components/common/CustomDropdown';
import ChartToolbar from '../../../components/common/ChartToolbar';
import ChartSearchInput from '../../../components/common/ChartSearchInput';
import ChartLegend from '../../../components/common/ChartLegend';
import { SearchEmptyState } from '../../../components/common/ChartEmptyState';
import DashboardShimmer from '../../../components/common/DashboardShimmer';
import LiveTickerValue from '../../../components/common/LiveTickerValue';
import NeuromorphicButton from '../../../components/common/NeuromorphicButton';
import '../../../components/charts/DashboardSection.css';
import './CycleCountShared.css';
import * as Icons from 'lucide-react';

const COLOR_PROCESSED = '#10B981'; // Green (Completed)
const COLOR_UNPROCESSED = '#3B82F6'; // Blue (Unprocessed)

export default function DcValidationSection() {
  const navigate = useNavigate();
  const { data, totals, isLoading, error, highlightedPlant, connectionStatus } = useDcValidation();

  const [searchFilter, setSearchFilter] = useState('');
  const [sortBy, setSortBy] = useState('UNPROCESSED_DESC');
  const [tableSort, setTableSort] = useState('UNPROCESSED_DESC');

  const handleStoreClick = (row) => {
    const storeCode = row.Reciving_Plant || row.Store_Code || '';
    if (!storeCode) return;

    // Calculate last 7 days (current - 7)
    const today = new Date();
    const past = new Date();
    past.setDate(today.getDate() - 7);

    const formatDate = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    saveDashboardReturnPoint('dc_validation');
    navigate('/reports/dc-report', {
      state: {
        storeCode,
        storeName: row.STORE_NAME || '',
        fromDate: formatDate(past),
        toDate: formatDate(today)
      }
    });
  };

  const getRowDate = (row) => {
    const raw = row?.DATE || row?.Date || row?.date;
    if (raw) {
      const parsed = String(raw).trim().split('T')[0].split(' ')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(parsed)) return parsed;
    }
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleHuClick = (row, status) => {
    const storeCode = row.Reciving_Plant || row.Store_Code || '';
    if (!storeCode) return;

    const targetDate = getRowDate(row);

    saveDashboardReturnPoint('dc_validation');
    navigate('/reports/hu-report', {
      state: {
        receivingPlant: storeCode,
        huStatus: status, // '1' for Processed, '0' for Unprocessed
        fromDate: targetDate,
        toDate: targetDate,
        date: targetDate
      }
    });
  };

  const handleArticleQtyClick = (row) => {
    const storeCode = row.Reciving_Plant || row.Store_Code || '';
    if (!storeCode) return;

    const targetDate = getRowDate(row);

    saveDashboardReturnPoint('dc_validation');
    navigate('/reports/allocated-store-report', {
      state: {
        storeCode: storeCode,
        fromDate: targetDate,
        toDate: targetDate
      }
    });
  };

  const sortOptions = useMemo(() => [
    { value: 'PROCESSED_DESC', label: 'Most Processed HU' },
    { value: 'PROCESSED_ASC', label: 'Least Processed HU' },
    { value: 'UNPROCESSED_DESC', label: 'Most Unprocessed HU' },
    { value: 'UNPROCESSED_ASC', label: 'Least Unprocessed HU' },
    { value: 'ARTICLES_DESC', label: 'Highest Article Qty' }
  ], []);

  // Filtered + sorted data for the chart
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    let result = [...data];

    // Search
    if (searchFilter.trim()) {
      const term = searchFilter.toLowerCase();
      result = result.filter(row =>
        (row.Reciving_Plant && row.Reciving_Plant.toLowerCase().includes(term)) ||
        (row.STORE_NAME && row.STORE_NAME.toLowerCase().includes(term))
      );
    }

    // Sort
    if (sortBy === 'PROCESSED_DESC') {
      result.sort((a, b) => Number(b.PROCESSED_HU || 0) - Number(a.PROCESSED_HU || 0));
    } else if (sortBy === 'PROCESSED_ASC') {
      result.sort((a, b) => Number(a.PROCESSED_HU || 0) - Number(b.PROCESSED_HU || 0));
    } else if (sortBy === 'UNPROCESSED_DESC') {
      result.sort((a, b) => Number(b.UNPROCESSED_HU || 0) - Number(a.UNPROCESSED_HU || 0));
    } else if (sortBy === 'UNPROCESSED_ASC') {
      result.sort((a, b) => Number(a.UNPROCESSED_HU || 0) - Number(b.UNPROCESSED_HU || 0));
    } else if (sortBy === 'ARTICLES_DESC') {
      result.sort((a, b) => Number(b.PROCESSED_ARTICLE_QTY || 0) - Number(a.PROCESSED_ARTICLE_QTY || 0));
    }

    // Format for GroupedBarChart
    return result.map(row => ({
      name: row.Reciving_Plant, 
      fullName: row.STORE_NAME || row.Reciving_Plant,
      Processed: Number(row.PROCESSED_HU || 0),
      Unprocessed: Number(row.UNPROCESSED_HU || 0)
    }));
  }, [data, searchFilter, sortBy]);

  // Separate sorted data for the Data Grid
  const tableData = useMemo(() => {
    if (!data || data.length === 0) return [];
    let result = [...data];

    // Sort for table
    if (tableSort === 'PROCESSED_DESC') {
      result.sort((a, b) => Number(b.PROCESSED_HU || 0) - Number(a.PROCESSED_HU || 0));
    } else if (tableSort === 'PROCESSED_ASC') {
      result.sort((a, b) => Number(a.PROCESSED_HU || 0) - Number(b.PROCESSED_HU || 0));
    } else if (tableSort === 'UNPROCESSED_DESC') {
      result.sort((a, b) => Number(b.UNPROCESSED_HU || 0) - Number(a.UNPROCESSED_HU || 0));
    } else if (tableSort === 'UNPROCESSED_ASC') {
      result.sort((a, b) => Number(a.UNPROCESSED_HU || 0) - Number(b.UNPROCESSED_HU || 0));
    } else if (tableSort === 'ARTICLES_DESC') {
      result.sort((a, b) => Number(b.PROCESSED_ARTICLE_QTY || 0) - Number(a.PROCESSED_ARTICLE_QTY || 0));
    }

    return result;
  }, [data, tableSort]);

  if (isLoading) return <DashboardShimmer title="DC Validation" />;

  if (error) {
    return <div className="ds-error">{error}</div>;
  }

  const processedTotal = Number(totals?.PROCESSED_HU || 0);
  const unprocessedTotal = Number(totals?.UNPROCESSED_HU || 0);
  const totalHUs = processedTotal + unprocessedTotal;
  const processingRate = totalHUs > 0 ? ((processedTotal / totalHUs) * 100).toFixed(2) : 0;



  return (
    <div className="cc-container">
      <SectionHeader 
        title="DC Validation" 
        subtitle="Overview of Distribution Center validation progress"
        icon={<Icons.Building size={44} color="#3b82f6" strokeWidth={2.2} />}
        rightContent={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className={`live-sync-pill ${connectionStatus || 'connecting'}`} title={`Real-time sync: ${connectionStatus}`}>
              <span className="live-sync-dot" />
              {connectionStatus === 'connected' ? 'Live' : connectionStatus === 'connecting' ? 'Connecting...' : 'Offline'}
            </div>
            <DateBadge />
          </div>
        } 
      />

      {/* 1. KPI Row */}
      <div className="cc-kpi-row" style={{ '--kpi-cols': 4 }}>
        <KpiCard2
          title="Processed HUs"
          value={<LiveTickerValue value={processedTotal} />}
          badgeVariant="success"
          icon={<Icons.CheckSquare />}
        />
        <KpiCard2
          title="Unprocessed HUs"
          value={<LiveTickerValue value={unprocessedTotal} />}
          badge="Backlog"
          badgeVariant="warning"
          icon={<Icons.Package />}
        />
        <KpiCard2
          title="Validated Articles"
          value={<LiveTickerValue value={Number(totals?.PROCESSED_ARTICLE_QTY || 0)} />}
          subtext="Total items inside processed HUs"
          badgeVariant="info"
          icon={<Icons.Layers />}
        />
        <KpiCard2
          title="Processing Rate"
          value={<LiveTickerValue value={processingRate} suffix="%" />}
          badgeVariant={processingRate >= 95 ? "success" : processingRate >= 80 ? "warning" : "danger"}
          icon={<Icons.CheckSquare />}
        />
      </div>

      {/* SPLIT LAYOUT FOR CHART AND TABLE */}
      <div className="cc-split-layout">
        {/* 2. Charts Row */}
        <div className="cc-card">
        <ChartToolbar
          leftContent={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Processed vs Unprocessed
              </h3>
            </div>
          }
          rightContent={
            <>
              <CustomDropdown
                options={sortOptions}
                value={sortBy}
                onChange={setSortBy}
                prefix="Sort:"
                buttonStyle={{ minWidth: 'auto', gap: '8px' }}
                menuStyle={{ left: 'auto', right: 0, minWidth: '200px' }}
              />
              <ChartSearchInput
                value={searchFilter}
                onChange={setSearchFilter}
                onClear={() => setSearchFilter('')}
              />
            </>
          }
        />

        {/* Legend */}
        <ChartLegend items={[
          { color: COLOR_PROCESSED, label: 'Processed HU' },
          { color: COLOR_UNPROCESSED, label: 'Unprocessed HU' },
        ]} />

        {/* Chart Container */}
        <div style={{ minHeight: '275px', maxHeight: '275px', height: '275px', width: '100%', position: 'relative' }}>
          {chartData.length === 0 ? (
            <SearchEmptyState 
              searchFilter={searchFilter}
              title={`No Stores Found for "${searchFilter}"`}
              subtitle="Try a different store code or clear your search."
              onClearSearch={() => setSearchFilter('')}
            />
          ) : (
            <div className="dc-validation-chart-scroll">
              <div 
                style={{ 
                  minWidth: `max(100%, ${Math.max(chartData.length * 70, 520)}px)`, 
                  width: '100%', 
                  height: '100%' 
                }}
              >
                <GroupedBarChart
                  data={chartData}
                  bars={[
                    { dataKey: 'Processed', color: COLOR_PROCESSED, label: 'Processed HU' },
                    { dataKey: 'Unprocessed', color: COLOR_UNPROCESSED, label: 'Unprocessed HU' }
                  ]}
                  height="100%"
                  hideLegend={true}
                  showValues={true}
                  isAnimationActive={false}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Data Grid */}
      <DashboardDataGrid
        title={
          <span>
            DC VALIDATION <span className="hide-on-mobile">SUMMARY</span>
          </span>
        }
        subtitle={
          <span className="hide-on-mobile">
            {`${tableData.length} store${tableData.length !== 1 ? 's' : ''}`}
          </span>
        }
  //  tableScrollStyle={{ flex: 1, minHeight: 0, maxHeight: 'none', height: '100%' }}     
        innerWrapperStyle={{ minWidth: 'auto', width: '100%' }}
        tableStyle={{ width: '100%', tableLayout: 'auto' }}
        tableClassName="dc-grid-table"
        headerAction={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CustomDropdown
              options={sortOptions}
              value={tableSort}
              onChange={setTableSort}
              prefix="Sort:"
              buttonStyle={{ minWidth: 'auto', gap: '8px', height: '28px', display: 'inline-flex', alignItems: 'center' }}
              menuStyle={{ left: 'auto', right: 0, minWidth: '200px' }}
            />
            <NeuromorphicButton 
              value="View Summary" 
              icon={<Icons.ExternalLink size={12} />} 
              onClick={() => {
                saveDashboardReturnPoint('dc_validation');
                navigate('/reports/hu-summary');
              }}
              style={{ height: '28px', minHeight: '28px', display: 'inline-flex', alignItems: 'center', margin: 0 }}
            />
          </div>
        }
        headers={[
          'Store',
          'Processed HU Qty',
          'Unprocessed HU Qty',
          'Validated HU Article Qty'
        ]}
        data={tableData}
        emptyStateContent={
          <tr>
            <td colSpan={4} className="cc-data-grid-empty-cell">
              No validation data found
            </td>
          </tr>
        }
        renderRow={(row, idx) => {
          const processed = Number(row.PROCESSED_HU || 0);
          const unprocessed = Number(row.UNPROCESSED_HU || 0);
          const articles = Number(row.PROCESSED_ARTICLE_QTY || 0);
          const isRowHighlighted = highlightedPlant && (highlightedPlant === row.Reciving_Plant || highlightedPlant === row.STORE_NAME);

          return (
            <tr key={row.Reciving_Plant || idx} className={`cc-data-grid-tr ${isRowHighlighted ? 'row-updated-pulse' : ''}`}>
              <td 
                className="cc-data-grid-td cc-data-grid-td-bold" 
                onClick={() => handleStoreClick(row)}
                title="Click to view DC Store Report"
              >
                <div className="cc-row-tooltip-wrapper dc-clickable-cell">
                  <span style={{ color: '#2563eb', fontWeight: 700 }}>
                    {row.Reciving_Plant || '—'}
                    {row.Reciving_Plant && <Icons.ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />}
                  </span>
                  {row.STORE_NAME && (
                    <div className="cc-row-tooltip">
                      {row.STORE_NAME}
                    </div>
                  )}
                </div>
              </td>
              <td 
                className="cc-data-grid-td" 
                onClick={() => handleHuClick(row, '1')}
                title="Click to view Processed HU Details"
              >
                <span 
                  className="dc-clickable-cell"
                  style={{ color: COLOR_PROCESSED, fontWeight: 700 }}
                >
                  {processed.toLocaleString('en-IN')}
                  <Icons.ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
                </span>
              </td>
              <td 
                className={unprocessed > 0 ? 'cc-data-grid-td' : 'cc-data-grid-td vmm-cursor-blocked'}
                onClick={unprocessed > 0 ? () => handleHuClick(row, '0') : undefined}
                title={unprocessed > 0 ? "Click to view Unprocessed HU Details" : "No Unprocessed HUs"}
                style={unprocessed > 0 ? { cursor: 'pointer' } : undefined}
              >
                {unprocessed > 0 ? (
                  <span className="dc-clickable-cell" style={{ display: 'inline-flex', justifyContent: 'center', alignItems: 'center', background: '#eff6ff', color: '#3B82F6', fontWeight: 700, borderRadius: '4px', padding: '1px 6px', fontSize: '11px' }}>
                    {unprocessed.toLocaleString('en-IN')}
                    <Icons.ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
                  </span>
                ) : (
                  <span className="vmm-cursor-blocked" style={{ display: 'inline-flex', justifyContent: 'center', alignItems: 'center', background: '#dcfce7', color: '#16a34a', fontWeight: 700, borderRadius: '4px', padding: '1px 6px', fontSize: '11px' }}>✓ Clear</span>
                )}
              </td>
              <td 
                className="cc-data-grid-td" 
                onClick={() => handleArticleQtyClick(row)}
                title="Click to view Allocated Store Report"
              >
                <span 
                  className="dc-clickable-cell"
                  style={{ color: '#0ea5e9', fontWeight: 700 }}
                >
                  {articles.toLocaleString('en-IN')}
                  <Icons.ExternalLink size={11} style={{ display: 'inline', marginLeft: 4, verticalAlign: 'middle', opacity: 0.78 }} />
                </span>
              </td>
            </tr>
          );
        }}
      />
      </div>
    </div>
  );
}




