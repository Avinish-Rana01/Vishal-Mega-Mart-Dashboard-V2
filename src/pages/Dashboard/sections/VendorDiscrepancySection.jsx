import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './VendorDiscrepancySection.css';
import { useVendorDiscrepancy } from '../../../hooks/useDashboardData';
import SectionHeader, { DateBadge } from '../../../components/common/SectionHeader';
import KpiCard2 from '../../../components/charts/KpiCard2';
import LiveTickerValue from '../../../components/common/LiveTickerValue';
import GroupedBarChart from '../../../components/charts/GroupedBarChart';
import ComposedChart from '../../../components/charts/ComposedChart';
import SemiDonutChart from '../../../components/charts/SemiDonutChart';
import ChartToolbar from '../../../components/common/ChartToolbar';
import CustomDropdown from '../../../components/common/CustomDropdown';
import NeuromorphicButton from '../../../components/common/NeuromorphicButton';
import '../../../components/charts/DashboardSection.css';
import './CycleCountShared.css'; // For cc-container, cc-kpi-row, etc.
import * as Icons from 'lucide-react';
import { saveDashboardReturnPoint } from '../../../utils/dashboardNavigationMemory';

// Helper to safely parse numbers with commas, strings, or % signs without producing NaN
const parseNum = (val) => {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  const n = parseFloat(String(val).replace(/,/g, '').replace(/%/g, '').trim());
  return Number.isNaN(n) ? 0 : n;
};

// Helper to truncate long vendor names to max 2 words with ellipsis on chart axis
const formatVendorTick = (name) => {
  if (!name) return '';
  const words = String(name).trim().split(/\s+/);
  if (words.length > 2) {
    const twoWords = words.slice(0, 2).join(' ');
    return twoWords.length > 16 ? `${twoWords.substring(0, 14)}...` : `${twoWords}...`;
  }
  const joined = words.join(' ');
  return joined.length > 16 ? `${joined.substring(0, 14)}...` : joined;
};

const VOLUME_SORT_OPTIONS = [
  { value: 'EXPECTED_DESC', label: 'Highest Expected' },
  { value: 'EXPECTED_ASC', label: 'Lowest Expected' }
];

const VARIANCE_SORT_OPTIONS = [
  { value: 'DIFF_QTY_DESC', label: 'Highest Variance' },
  { value: 'DIFF_PER_DESC', label: 'Highest Discrepancy %' }
];

const SORT_TO_API = {
  EXPECTED_DESC: { sortColumn: 'EXPECTED QTY', sortDirection: 'desc' },
  EXPECTED_ASC: { sortColumn: 'EXPECTED QTY', sortDirection: 'asc' },
  DIFF_QTY_DESC: { sortColumn: 'VARIANCE', sortDirection: 'desc' },
  DIFF_PER_DESC: { sortColumn: 'DISCREPANCY(%)', sortDirection: 'desc' },
};

const SORT_TO_SCOPE_INFO = {
  DIFF_PER_DESC: 'KPI values and Global Receiving Accuracy are based on top 10 vendors with highest discrepancy %',
  DIFF_QTY_DESC: 'KPI values and Global Receiving Accuracy are based on top 10 vendors with highest variance',
  EXPECTED_DESC: 'KPI values and Global Receiving Accuracy are based on top 10 vendors with highest expected quantity',
  EXPECTED_ASC: 'KPI values and Global Receiving Accuracy are based on top 10 vendors with lowest expected quantity',
};

export default function VendorDiscrepancySection() {
  const navigate = useNavigate();
  const [chartView, setChartView] = useState('variance');
  const [volumeSort, setVolumeSort] = useState('EXPECTED_DESC');
  const [varianceSort, setVarianceSort] = useState('DIFF_PER_DESC');

  const activeSort = chartView === 'volume' ? volumeSort : varianceSort;
  const setActiveSort = chartView === 'volume' ? setVolumeSort : setVarianceSort;
  const apiSort = SORT_TO_API[activeSort] || SORT_TO_API.DIFF_PER_DESC;
  const activeSortInfo = SORT_TO_SCOPE_INFO[activeSort] || SORT_TO_SCOPE_INFO.DIFF_PER_DESC;
  const { data, totals, isLoading, error, connectionStatus } = useVendorDiscrepancy(apiSort.sortColumn, apiSort.sortDirection);

  // Derived Metrics for Charts & Lists
  const { barData, composedData, totalExpectedRaw, totalScannedRaw, discrepancyPercent } = useMemo(() => {
    if (!data || !totals) return { barData: [], composedData: [], totalExpectedRaw: 0, totalScannedRaw: 0, discrepancyPercent: '0%' };

    // 1. Robust sort with tie-breakers and NaN prevention
    const sortedData = [...data].sort((a, b) => {
      switch (activeSort) {
        case 'EXPECTED_DESC': {
          const diff = parseNum(b.ACTUAL_QTY) - parseNum(a.ACTUAL_QTY);
          if (diff !== 0) return diff;
          return Math.abs(parseNum(b.DIFF_QTY)) - Math.abs(parseNum(a.DIFF_QTY));
        }
        case 'EXPECTED_ASC': {
          const diff = parseNum(a.ACTUAL_QTY) - parseNum(b.ACTUAL_QTY);
          if (diff !== 0) return diff;
          return Math.abs(parseNum(a.DIFF_QTY)) - Math.abs(parseNum(b.DIFF_QTY));
        }
        case 'DIFF_QTY_DESC': {
          const diff = Math.abs(parseNum(b.DIFF_QTY)) - Math.abs(parseNum(a.DIFF_QTY));
          if (diff !== 0) return diff;
          return parseNum(b.ACTUAL_QTY) - parseNum(a.ACTUAL_QTY);
        }
        case 'DIFF_PER_DESC': {
          const diff = parseNum(b.DIFF_PER) - parseNum(a.DIFF_PER);
          if (diff !== 0) return diff;
          return Math.abs(parseNum(b.DIFF_QTY)) - Math.abs(parseNum(a.DIFF_QTY));
        }
        default:
          return parseNum(b.ACTUAL_QTY) - parseNum(a.ACTUAL_QTY);
      }
    });

    const top10 = sortedData.slice(0, 10);

    const barData = top10.map(row => ({
      name: row.VENDOR_NAME,
      fullName: row.VENDOR_NAME,
      vendorCode: row.VENDOR_CODE || '',
      vendorName: row.VENDOR_NAME || '',
      TOTAL_QTY: Number(row.TOTAL_QTY || 0),
      Expected: Number(row.ACTUAL_QTY || 0),
      Scanned: Number(row.SCANNED_QTY || 0),
      DIFF_PER: row.DIFF_PER !== undefined && row.DIFF_PER !== null
        ? Number(row.DIFF_PER)
        : (Number(row.ACTUAL_QTY || 0) > 0
          ? (Math.abs(Number(row.DIFF_QTY || 0)) / Number(row.ACTUAL_QTY)) * 100
          : 0)
    }));

    const composedData = top10.map(row => ({
      name: row.VENDOR_NAME,
      fullName: row.VENDOR_NAME,
      vendorCode: row.VENDOR_CODE || '',
      vendorName: row.VENDOR_NAME || '',
      TOTAL_QTY: Number(row.TOTAL_QTY || 0),
      DIFF_QTY: Math.abs(Number(row.DIFF_QTY || 0)),
      DIFF_PER: Number(row.DIFF_PER || 0)
    }));

    // 2. Global Breakdowns
    const totalExpectedRaw = Number((totals.ACTUAL_QTY || '0').replace(/,/g, ''));
    const totalScannedRaw = Number((totals.SCANNED_QTY || '0').replace(/,/g, ''));
    const totalDiffRaw = Number((totals.DIFF_QTY || '0').replace(/,/g, ''));

    const discrepancyPercent = totalExpectedRaw > 0
      ? `${((Math.abs(totalDiffRaw) / totalExpectedRaw) * 100).toFixed(2)}%`
      : '0%';

    return { barData, composedData, totalExpectedRaw, totalScannedRaw, discrepancyPercent };
  }, [data, totals, activeSort]);

  // Navigate to summary report filtered by clicked vendor
  const handleVendorClick = (vendorParam) => {
    let code = '';
    let name = '';

    if (typeof vendorParam === 'string') {
      // Clicked on XAxis text label (vendor name)
      const match = data?.find(row => row.VENDOR_NAME === vendorParam);
      code = match?.VENDOR_CODE || '';
      name = vendorParam;
    } else if (vendorParam && typeof vendorParam === 'object') {
      // Clicked on Bar payload object
      code = vendorParam.vendorCode || vendorParam.VENDOR_CODE || '';
      name = vendorParam.fullName || vendorParam.vendorName || vendorParam.name || '';
      if (!code && name) {
        const match = data?.find(row => row.VENDOR_NAME === name);
        code = match?.VENDOR_CODE || '';
      }
    }

    saveDashboardReturnPoint('vendor_discrepancy');
    navigate('/reports/vendor-discrepancy-summary', {
      state: {
        vendorCode: code,
        vendorName: name
      }
    });
  };

  const sectionSubtitle = (
    <span className="vd-subtitle-row">
      <span>Discrepancies between expected and scanned vendor deliveries</span>
      <span className="vd-sort-scope-pill">
        <Icons.Info size={12} strokeWidth={2.2} className="vd-sort-scope-icon" aria-hidden="true" />
        <span>{activeSortInfo}</span>
      </span>
    </span>
  );

  if (isLoading) {
    return (
      <section className="ds-section">
        <SectionHeader 
        title="VENDOR DISCREPANCY" 
        subtitle={sectionSubtitle}
        icon={<Icons.Truck size={44} color="#3b82f6" strokeWidth={2.2} />}
        rightContent={<DateBadge />} 
      />

        {/* 1. KPI Skeleton Row */}
        <div className="ds-kpi-row">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="ds-skeleton-box" style={{ height: '80px', borderRadius: '12px' }}>
              <div className="ds-shimmer" />
            </div>
          ))}
        </div>

        {/* 2. Charts Skeleton Row */}
        <div className="ds-charts-row ds-charts-row--2col">
          <div className="ds-skeleton-box" style={{ height: '330px', borderRadius: '20px' }}>
            <div className="ds-shimmer" />
          </div>
          <div className="ds-skeleton-box" style={{ height: '330px', borderRadius: '20px' }}>
            <div className="ds-shimmer" />
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return <div className="ds-error">{error}</div>;
  }

  // return (
  //   <section className="ds-section">
  //     <SectionHeader title="VENDOR DISCREPANCY" rightContent={<DateBadge />} />
  //     <div style={{ height: '370px' }}>
  //       <WorkInProgress 
  //         title="VENDOR DISCREPANCY" 
  //         description="We are currently upgrading this section."  
  //         targetDate="2026-08-29T16:00:00"
  //       />
  //     </div>
  //   </section>
  // );

  return (
    <section className="ds-section">
      <SectionHeader 
        title="VENDOR DISCREPANCY" 
        subtitle={sectionSubtitle}
        icon={<Icons.Truck size={44} color="#3b82f6" strokeWidth={2.2} />}
        rightContent={
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className={`live-sync-pill ${connectionStatus || 'connecting'}`} title={`Real-time sync: ${connectionStatus}`}>
              <span className="live-sync-dot"></span>
              {connectionStatus === 'connected' ? 'Live' : connectionStatus === 'connecting' ? 'Connecting...' : 'Offline'}
            </div>
            <DateBadge />
          </div>
        } 
      />

      {/* 1. KPI Row */}
      <div className="cc-kpi-row" style={{ '--kpi-cols': 4 }}>
        <KpiCard2
          title="Total Expected Qty"
          value={<LiveTickerValue value={totals?.ACTUAL_QTY || 0} />}
          icon={<Icons.Truck />}
        />
        <KpiCard2
          title="Total Actual Qty"
          value={<LiveTickerValue value={totals?.SCANNED_QTY || 0} />}
          badgeVariant="success"
          icon={<Icons.PackageCheck />}
        />
        <KpiCard2
          title="Current Discrepancy"
          value={<LiveTickerValue value={totals?.DIFF_QTY || 0} />}
          badge="Action Needed"
          badgeVariant="danger"
          icon={<Icons.AlertTriangle />}
        />
        <KpiCard2
          title="Discrepancy Rate"
          value={<LiveTickerValue value={discrepancyPercent} />}
          subtext="Overall % of missing items"
          badgeVariant="warning"
          icon={<Icons.Percent />}
        />
      </div>

      {/* 2. Charts Row */}
      <div className="ds-charts-row ds-charts-row--2col">
        {/* Left: Chart */}
        <div className="ds-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <ChartToolbar
            leftContent={
              <CustomDropdown
                options={[
                  { value: 'volume', label: 'Expected vs Actual' },
                  { value: 'variance', label: 'Discrepancy Data' }
                ]}
                value={chartView}
                onChange={setChartView}
                buttonStyle={{
                  backgroundColor: 'transparent',
                  backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%231e3a8a\' stroke-width=\'3\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e")',
                  backgroundPosition: 'right 4px center',
                  border: 'none',
                  paddingTop: 0,
                  paddingBottom: 0,
                  paddingLeft: 0,
                  paddingRight: '18px',
                  fontSize: 'inherit',
                  fontWeight: 'inherit',
                  color: 'inherit',
                  boxShadow: 'none',
                  textTransform: 'uppercase'
                }}
                menuStyle={{ left: 0, right: 'auto', minWidth: '320px', textTransform: 'none' }}
              />
            }
            rightContent={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CustomDropdown
                  options={chartView === 'volume' ? VOLUME_SORT_OPTIONS : VARIANCE_SORT_OPTIONS}
                  value={activeSort}
                  onChange={setActiveSort}
                  prefix="Sort:"
                  buttonStyle={{ minWidth: 'auto', gap: '8px', height: '28px', display: 'inline-flex', alignItems: 'center' }}
                  menuStyle={{ left: 'auto', right: 0, minWidth: '220px' }}
                />
                <NeuromorphicButton 
                  value="View Summary" 
                  icon={<Icons.ExternalLink size={12} />} 
                  onClick={() => {
                    saveDashboardReturnPoint('vendor_discrepancy');
                    navigate('/reports/vendor-discrepancy-summary');
                  }}
                  style={{ height: '28px', minHeight: '28px', display: 'inline-flex', alignItems: 'center', margin: 0 }}
                />
              </div>
            }
            style={{ marginBottom: '8px' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
              {chartView === 'volume' ? "Comparison of expected vs physically scanned quantities" : "Discrepancy volume and percentage by vendor"}
            </p>

            {/* Fixed Custom Legend - Aligned Right */}
            {chartView === 'volume' ? (
              <div style={{ display: 'flex', gap: '20px', fontSize: '12px', color: '#64748b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3B82F6' }}></span>
                  Expected Qty
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10B981' }}></span>
                  Actual Qty
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '20px', fontSize: '12px', color: '#64748b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3B82F6' }}></span>
                  Discrepancy Qty
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#EF5350' }}></span>
                  Discrepancy %
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Chart Area */}
          <div className="vmm-chart-scroll-container">
            <div style={{ width: '200%', height: '240px' }}>
              {chartView === 'volume' ? (
                <GroupedBarChart
                  data={barData}
                  bars={[
                    { dataKey: 'Expected', color: '#3B82F6', label: 'Expected Qty' },
                    { dataKey: 'Scanned', color: '#10B981', label: 'Actual Qty' }
                  ]}
                  height={240}
                  hideLegend={true}
                  showValues={true}
                  margin={{ top: 30, right: 10, left: -20, bottom: 15 }}
                  xAxisTickFormatter={formatVendorTick}
                  onBarClick={handleVendorClick}
                  onAxisClick={handleVendorClick}
                  customTooltip={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const dataObj = payload[0].payload;
                      return (
                        <div style={{ backgroundColor: '#fff', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
                          <p style={{ margin: '0 0 8px', fontWeight: 'bold', color: '#1e293b' }}>{dataObj.fullName || label}</p>
                          <div style={{ display: 'flex', alignItems: 'center', margin: '4px 0' }}>
                            <span style={{ color: '#475569', fontSize: '13px', marginRight: '16px' }}>Total Stock:</span>
                            <span style={{ fontWeight: 'bold', color: '#0f172a', fontSize: '13px', marginLeft: 'auto' }}>{dataObj.TOTAL_QTY}</span>
                          </div>
                          {payload.map((entry, index) => (
                            <div key={`item-${index}`} style={{ display: 'flex', alignItems: 'center', margin: '4px 0' }}>
                              <div style={{ width: '10px', height: '10px', backgroundColor: entry.color, marginRight: '8px', borderRadius: '50%' }}></div>
                              <span style={{ color: '#475569', fontSize: '13px', marginRight: '16px' }}>{entry.name}:</span>
                              <span style={{ fontWeight: 'bold', color: '#0f172a', fontSize: '13px', marginLeft: 'auto' }}>{entry.value}</span>
                            </div>
                          ))}
                          <div style={{ display: 'flex', alignItems: 'center', margin: '6px 0 0', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
                            <div style={{ width: '10px', height: '10px', backgroundColor: '#EF5350', marginRight: '8px', borderRadius: '50%' }}></div>
                            <span style={{ color: '#475569', fontSize: '13px', marginRight: '16px' }}>Discrepancy %:</span>
                            <span style={{ fontWeight: 'bold', color: '#EF5350', fontSize: '13px', marginLeft: 'auto' }}>
                              {Number(dataObj.DIFF_PER || 0).toFixed(2)}%
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              ) : (
                <ComposedChart
                  data={composedData}
                  bars={[
                    { dataKey: 'DIFF_QTY', color: '#3B82F6', label: 'Discrepancy Qty', yAxisId: 'left' }
                  ]}
                  lines={[
                    { dataKey: 'DIFF_PER', color: '#EF5350', label: 'Discrepancy %', yAxisId: 'right' }
                  ]}
                  height={240}
                  hideLegend={true}
                  showValues={true}
                  margin={{ top: 25, right: 15, left: -20, bottom: 15 }}
                  xAxisTickFormatter={formatVendorTick}
                  onBarClick={handleVendorClick}
                  onAxisClick={handleVendorClick}
                  tooltipFormatter={(val, name) => name === 'Discrepancy Qty' ? `-${val}` : `${val}%`}
                />
              )}
            </div>
          </div>
        </div>

        <div className="ds-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3 className="ds-card-title">Global Receiving Accuracy</h3>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>Overall receipt fulfillment rate across all vendor shipments</p>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '10px' }}>
            <SemiDonutChart
              value={totalScannedRaw}
              maxValue={totalExpectedRaw}
              centerLabel="Received"
              primaryColor="#3B82F6"
            />
          </div>
        </div>
      </div>
    </section>
  );
}





