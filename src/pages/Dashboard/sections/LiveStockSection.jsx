import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveStock } from '../../../hooks/useDashboardData';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LabelList } from 'recharts';
import DashboardShimmer from '../../../components/common/DashboardShimmer';
import { RefreshCw, Store, Database, LineChart, Target, ExternalLink } from 'lucide-react';
import NeuromorphicButton from '../../../components/common/NeuromorphicButton';
import LiveStockDetailsModal from '../../../components/modals/LiveStockDetailsModal';
import ChartPaginator from '../../../components/common/ChartPaginator';
import KpiCard2 from '../../../components/charts/KpiCard2';
import LiveTickerValue from '../../../components/common/LiveTickerValue';
import SectionHeader, { DateBadge } from '../../../components/common/SectionHeader';
import { SearchEmptyState, GlobalEmptyState } from '../../../components/common/ChartEmptyState';
import ChartToolbar from '../../../components/common/ChartToolbar';
import ChartSearchInput from '../../../components/common/ChartSearchInput';
import { AccuracyTooltip, StoreBarTooltip } from '../../../components/charts/LiveStockTooltips';
import CustomDropdown from '../../../components/common/CustomDropdown';
import '../../../components/charts/DashboardSection.css';
import './common.css';
import './CycleCountShared.css'; // For cc-container, cc-kpi-row, cc-split-layout, etc.
import './LiveStockSection.css';
import { useIsInViewport } from '../../../hooks/useIsInViewport';
import '../Dashboard.css';
import { saveDashboardReturnPoint, useSessionState } from '../../../utils/dashboardNavigationMemory';

// Custom RFID Icon
const RfidIcon = ({ size = 24, strokeWidth = 2, color = "currentColor", ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M4 9a10 10 0 0 1 16 0" />
    <path d="M7 13a6 6 0 0 1 10 0" />
    <path d="M10 17a2 2 0 0 1 4 0" />
    <text x="12" y="23" fontSize="6" fontWeight="800" textAnchor="middle" fill={color} stroke="none">RFID</text>
  </svg>
);

// Custom Clipboard Chart Icon matching exact design
const ClipboardChartIcon = ({ size = 44, color = "#3b82f6" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    {/* Board Body */}
    <path d="M16 5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"></path>
    {/* Clip Bar */}
    <rect x="8" y="3" width="8" height="4" rx="1.5"></rect>
    {/* Clip Top Bump */}
    <path d="M10 3V2a2 2 0 0 1 4 0v1"></path>
    
    {/* Vertical Bars */}
    <line x1="8" y1="17" x2="8" y2="14"></line>
    <line x1="12" y1="17" x2="12" y2="11"></line>
    <line x1="16" y1="17" x2="16" y2="13"></line>
    
    {/* Wavy Line Chart */}
    <path d="M6 12c1.5-1.5 2.5-3 4-1 1.5 2 2.5-2 5-3.5"></path>
    {/* Line Chart Dot */}
    <circle cx="15" cy="7.5" r="1.5" fill={color} stroke="none"></circle>
  </svg>
);

const operatorOptions = [
  { value: '<', label: 'Less (<)' },
  { value: '>', label: 'Greater (>)' },
  { value: '=', label: 'Equal (=)' }
];

const sortOptions = [
  { value: 'CODE_ASC', label: 'Store Code (A-Z)' },
  { value: 'DIFF_DESC', label: 'Highest Variance' },
  { value: 'ACC_ASC', label: 'Lowest Accuracy' },
  { value: 'SAP_DESC', label: 'Highest Volume' }
];
// ---------------------------

// ---- Memoized Charts ----
const MemoizedLiveStockChart = React.memo(({ barChartData, onBarClick, highlightedStore }) => {
  const [ref, hasBeenVisible] = useIsInViewport();
  const needsScroll = barChartData.length > 10;
  return (
    <div ref={ref} style={{ height: '100%', overflowX: needsScroll ? 'auto' : 'hidden', minHeight: '240px' }}>
      {hasBeenVisible && (
        <div style={{ ...(needsScroll ? { minWidth: `${barChartData.length * 64}px` } : {}), width: '100%', height: '240px' }}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={barChartData}
              barGap={4}
              barCategoryGap="24%"
              margin={{ top: 8, right: 16, left: 0, bottom: 10 }}
            >
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: '#475569', fontWeight: 600 }}
                dy={4}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="number"
                width={48}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
              />
              <RechartsTooltip
                cursor={{ fill: '#f1f5f9' }}
                content={<StoreBarTooltip />}
              />

              {/* Grouped vertical bars: RFID (blue) and Difference (red) */}
              <Bar dataKey="RFID" fill="url(#blue-gradient)" barSize={18} radius={[4, 4, 0, 0]} cursor="pointer" onClick={onBarClick} isAnimationActive={true} animationDuration={800}>
                {barChartData.map((entry, index) => (
                  <Cell 
                    key={`cell-rfid-${index}`} 
                    className={highlightedStore && highlightedStore === entry.name ? 'bar-updated-pulse' : ''}
                  />
                ))}
              </Bar>
              <Bar dataKey="Difference" fill="#EF5350" barSize={18} radius={[4, 4, 0, 0]} cursor="pointer" onClick={onBarClick} isAnimationActive={true} animationDuration={800} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
});

const MemoizedPieChart = React.memo(({ accuracyPieData }) => {
  const [ref, hasBeenVisible] = useIsInViewport();
  return (
    <div ref={ref} style={{ width: '100%', height: '100%', minHeight: '200px' }}>
      {hasBeenVisible && (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={accuracyPieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="65%"
              outerRadius="100%"
              paddingAngle={3}
              stroke="none"
              isAnimationActive={true}
              animationDuration={800}
              cornerRadius={5}
            >
              {accuracyPieData.map((entry, idx) => (
                <Cell key={idx} fill={entry.fill} />
              ))}
            </Pie>
            <RechartsTooltip content={<AccuracyTooltip />} wrapperStyle={{ zIndex: 1000, outline: 'none' }} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
});

export default function LiveStockSection() {
  // === STATE MANAGEMENT ===
  // Global Data & Context
  const { 
    data: realData, 
    totals: realTotals, 
    isLoading, 
    isRefreshing,
    error, 
    refresh,
    highlightedStore,
    connectionStatus
  } = useLiveStock();
  const data = realData;
  const totals = realTotals;
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().split('T')[0];

  // Filtering & Search State
  const [searchStore, setSearchStore] = useSessionState('ls_search_store', ''); // Text input for searching by store code/name
  const [filterField, setFilterField] = React.useState('ALL'); // Which metric to filter by
  const [filterOp, setFilterOp] = React.useState('<'); // Mathematical operator for filtering (<, >, =)
  const [filterVal, setFilterVal] = React.useState(''); // The numerical threshold for the filter
  const [appliedFilter, setAppliedFilter] = React.useState({ field: 'ALL', op: '<', val: '' }); // The active filter currently applied to the dataset
  const [filterError, setFilterError] = React.useState(''); // Validation error messages for filter input

  // Sorting State
  const [sortBy, setSortBy] = useSessionState('ls_sort_by', 'CODE_ASC'); // Active sorting metric (e.g., Variance, Accuracy)
  const [isViewAllOpen, setIsViewAllOpen] = React.useState(false);

  /**
   * Validates and applies the user's custom filter criteria.
   * Ensures the input is a valid number and within the 0-100 range for accuracy.
   */
  const handleApplyFilter = React.useCallback(() => {
    const value = String(filterVal).trim();
    if (value === '') {
      setFilterError('Please enter a value');
      return;
    }
    const numValue = Number(value);
    if (!Number.isFinite(numValue)) {
      setFilterError('Please enter a valid number');
      return;
    }
    if (numValue < 0 || numValue > 100) {
      setFilterError('Accuracy must be between 0 and 100');
      return;
    }
    setFilterError('');
    setAppliedFilter({ field: 'Accuracy', op: filterOp, val: numValue });
  }, [filterVal, filterOp]);

  /**
   * Computes the final dataset to be displayed in the charts.
   * This is a multi-step data pipeline:
   * 1. Search: Filters out stores that don't match the search text.
   * 2. Filter: Applies the mathematical comparison (e.g., Accuracy < 80).
   * 3. Sort: Orders the remaining data based on the selected metric.
   */
  const filteredData = React.useMemo(() => {
    if (!data) return [];
    let result = data;

    // Step 1: Text Search
    if (searchStore.trim()) {
      const term = searchStore.toLowerCase();
      result = result.filter(row =>
        (row.STORE_CODE && row.STORE_CODE.toLowerCase().includes(term)) ||
        (row.STORE_NAME && row.STORE_NAME.toLowerCase().includes(term))
      );
    }

    if (appliedFilter.field !== 'ALL') {
      result = result.filter(row => {
        let fieldVal = 0;
        if (appliedFilter.field === 'Accuracy') {
          fieldVal = Number(row.PERCENTAGE) || 0;
        } else if (appliedFilter.field === 'SAP Stock') {
          fieldVal = Number(row.SAP_STOCK) || 0;
        } else if (appliedFilter.field === 'RFID Stock') {
          fieldVal = Number(row.RFID_STOCK) || 0;
        } else if (appliedFilter.field === 'Difference') {
          const sap = Number(row.SAP_STOCK) || 0;
          const rfid = Number(row.RFID_STOCK) || 0;
          fieldVal = sap > rfid ? sap - rfid : 0;
        }

        if (appliedFilter.op === '<') return fieldVal < appliedFilter.val;
        if (appliedFilter.op === '>') return fieldVal > appliedFilter.val;
        if (appliedFilter.op === '=') return fieldVal === appliedFilter.val;
        return true;
      });
    }

    // Step 3: Apply Sorting
    if (sortBy === 'DIFF_DESC') {
      result = [...result].sort((a, b) => Number(b.DIFFERENCE) - Number(a.DIFFERENCE));
    } else if (sortBy === 'ACC_ASC') {
      result = [...result].sort((a, b) => Number(a.PERCENTAGE) - Number(b.PERCENTAGE));
    } else if (sortBy === 'SAP_DESC') {
      result = [...result].sort((a, b) => Number(b.SAP_STOCK) - Number(a.SAP_STOCK));
    } else {
      // Default: Alphabetical by Store Code
      result = [...result].sort((a, b) => a.STORE_CODE.localeCompare(b.STORE_CODE));
    }

    return result;
  }, [data, searchStore, appliedFilter, sortBy]);

  /**
   * Transforms the filtered data into the exact schema required by the Recharts BarChart.
   * Calculates the exact Difference integer for the stacked bar visual.
   */
  const barChartData = React.useMemo(() => {
    return filteredData.map(row => {
      const percentage = Number(row.PERCENTAGE) || 0;
      const sap = Number(row.SAP_STOCK) || 0;
      const rfid = Number(row.RFID_STOCK) || 0;
      const difference = sap > rfid ? sap - rfid : 0;

      return {
        name: row.STORE_CODE,
        fullName: row.STORE_NAME || row.STORE_CODE,
        PERCENTAGE: percentage,
        RFID: rfid,
        SAP_STOCK: sap,
        Difference: difference,
        DATE: row.DATE || row.Date || row.stockDate || row.STOCK_DATE || row.syncDate || todayStr
      };
    });
  }, [filteredData, todayStr]);

  /**
   * Aggregates store performance into 4 distinct health buckets for the Coverage Distribution Donut Chart.
   * Calculates the total count of stores falling into: Excellent (>=95%), Good (90-95%), Average (80-90%), Poor (<80%).
   */
  const accuracyPieData = useMemo(() => {
    if (!data || data.length === 0) return [];

    let excellent = 0; // >= 95%
    let good = 0;      // 90 - 94.99%
    let average = 0;   // 80 - 89.99%
    let poor = 0;      // < 80%

    data.forEach(row => {
      const acc = Number(row.PERCENTAGE) || 0;
      if (acc >= 95) excellent++;
      else if (acc >= 90) good++;
      else if (acc >= 80) average++;
      else poor++;
    });

    const pieData = [];
    if (excellent > 0) pieData.push({ name: '>= 95%', value: excellent, fill: '#4ade80' }); // Green
    if (good > 0) pieData.push({ name: '90% - 95%', value: good, fill: '#2dd4bf' });      // Teal
    if (average > 0) pieData.push({ name: '80% - 90%', value: average, fill: '#fbbf24' });   // Yellow
    if (poor > 0) pieData.push({ name: '< 80%', value: poor, fill: '#f87171' });         // Red

    return pieData;
  }, [data]);

  const totalPieStores = useMemo(() => accuracyPieData.reduce((sum, item) => sum + item.value, 0), [accuracyPieData]);

  /**
   * Navigates the user to a detailed report view for a specific store
   * when a bar in the chart is clicked.
   */
  const handleBarClick = React.useCallback((dataProps) => {
    const storeCode = dataProps?.name || dataProps?.payload?.name;
    const payloadDate = dataProps?.DATE || dataProps?.payload?.DATE || todayStr;
    
    if (storeCode) {
      saveDashboardReturnPoint('live_stock');
      navigate('/reports/live-stock', { state: { store: storeCode, date: payloadDate } });
    }
  }, [navigate, todayStr]);

  /**
   * Parses the raw string totals (which contain commas) into pure integers
   * so they can be accurately displayed and calculated in the top KPI cards.
   */
  const { rawSap, rawRfid, rawDiff, accuracyPercent } = React.useMemo(() => {
    const sap = parseInt(totals?.SAP_STOCK?.toString().replace(/,/g, '') || 0, 10);
    const rfid = parseInt(totals?.RFID_STOCK?.toString().replace(/,/g, '') || 0, 10);
    const diff = parseInt(totals?.DIFFERENCE?.toString().replace(/,/g, '') || 0, 10);
    const percent = sap > 0 ? ((rfid / sap) * 100).toFixed(0) : 0;
    return { rawSap: sap, rawRfid: rfid, rawDiff: diff, accuracyPercent: percent };
  }, [totals]);

  if (isLoading) return <DashboardShimmer title="Live Stock" />;

  if (error) {
    return <div style={{ color: 'red', padding: '20px', background: '#fee2e2', borderRadius: '8px' }}>{error}</div>;
  }

  return (
    <div className="ls-dashboard-container">
      {/* Global SVG Defs for Gradients and Patterns */}
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <pattern id="striped-bar" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#fcf8f8ff" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#ff5c5cff" strokeWidth="4" />
          </pattern>
          <linearGradient id="blue-gradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#406bdeff" />
            <stop offset="100%" stopColor="#4370ecff" />
          </linearGradient>
        </defs>
      </svg>

      {/* Header */}
      <SectionHeader
        title="Live Stock"
        subtitle="Overview of stock status across all stores"
        icon={<ClipboardChartIcon />}
        rightContent={
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className={`live-sync-pill ${connectionStatus || 'connecting'}`} title={`Real-time sync: ${connectionStatus}`}>
              <span className="live-sync-dot"></span>
              <span>{connectionStatus === 'connected' ? 'Live' : connectionStatus === 'connecting' ? 'Connecting...' : 'Offline'}</span>
            </div>
            <DateBadge />
          </div>
        }
      />

      {/* ── KPI Row ─────────────────────────────────────────────────────── */}
      <div className="cc-kpi-row">
        <KpiCard2
          title="Total Stores"
          value={<LiveTickerValue value={data ? data.length : 0} />}
          subtext="Active stores"
          badge="Network"
          badgeVariant="info"
          icon={<Store />}
        />

        <KpiCard2
          title="Total SAP Stock"
          value={<LiveTickerValue value={totals?.SAP_STOCK || 0} />}
          subtext="Total expected volume"
          badge="System Data"
          badgeVariant="default"
          icon={<Database />}
        />

        <KpiCard2
          title="Total RFID Scanned"
          value={<LiveTickerValue value={totals?.RFID_STOCK || 0} />}
          subtext="Actual scanned items"
          badge="Physical"
          badgeVariant="default"
          icon={<RfidIcon />}
        />

        <KpiCard2
          title="Global Variance"
          value={<LiveTickerValue value={totals?.DIFFERENCE || 0} />}
          subtext="Items missing"
          badge="Gap"
          badgeVariant="warning"
          icon={<LineChart />}
        />

        {/* Overall Accuracy */}
        <KpiCard2
          title="Overall Accuracy"
          value={<LiveTickerValue value={accuracyPercent} suffix="%" />}
          subtext="Current global accuracy"
          badge="Live"
          badgeVariant="info"
          icon={<Target />}
        />
      </div>

      {/* ROW 2 & 3 Flex Container */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', width: '100%' }}>
          {/* ROW 2: Store Performance Bar Chart (60% width, positioned right) */}
          <div className="ls-card" style={{ flex: '1.5 1 500px', order: 2, minWidth: 0, margin: 0 }}>
          <ChartToolbar
            leftContent="STORE PERFORMANCE"
            rightContent={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {/* Accuracy Filter Controls */}
                <div className="ls-filter-container">
                  <div className="ls-filter-label">All Stores</div>
                  <CustomDropdown
                    options={operatorOptions}
                    value={filterOp}
                    onChange={(val) => {
                      setFilterOp(val);
                      if (String(filterVal).trim() !== '') {
                        const num = Number(filterVal);
                        if (Number.isFinite(num) && num >= 0 && num <= 100) {
                          setAppliedFilter({ field: 'Accuracy', op: val, val: num });
                        }
                      }
                    }}
                  />
                  <div className="ls-filter-input-wrapper">
                    <input
                      type="number"
                      className="ls-filter-input"
                      value={filterVal}
                      onChange={(e) => { setFilterVal(e.target.value); setFilterError(''); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleApplyFilter(); }}
                      placeholder="90"
                    />
                    <span className="ls-filter-percent">%</span>
                  </div>
                  <button
                    className="ls-filter-btn"
                    onClick={handleApplyFilter}
                    disabled={!String(filterVal).trim()}
                  >
                    OK
                  </button>
                </div>
                <ChartSearchInput
                  value={searchStore}
                  onChange={setSearchStore}
                  onClear={() => setSearchStore('')}
                  placeholder="Search Store..."
                />
                <NeuromorphicButton
                  value="View All"
                  icon={<ExternalLink size={12} />}
                  onClick={() => setIsViewAllOpen(true)}
                  disabled={!data || data.length === 0}
                  style={{
                    height: '28px',
                    minHeight: '28px',
                    padding: '0 13px',
                    borderWidth: '1px',
                    boxShadow: '0 1px 4px rgba(59, 130, 246, 0.1)',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            }
          />

          {filterError && (
            <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '8px', marginTop: '-8px' }}>
              <span style={{ color: '#dc2626', fontSize: '12px', fontWeight: '500' }}>
                {filterError}
              </span>
            </div>
          )}

          {/* Sticky Legend & Active Filter Bar */}
          <div className="ls-toolbar-secondary">

            <div className="ls-toolbar-controls-left">
              {/* Sort By Controls */}
              <CustomDropdown
                options={sortOptions}
                value={sortBy}
                onChange={(val) => setSortBy(val)}
                prefix="Sort:"
                buttonStyle={{ minWidth: '160px', justifyContent: 'space-between' }}
                menuStyle={{ left: 0, right: 'auto', minWidth: '180px' }}
              />

              {/* Active Filter Chip */}
              <div style={{ height: '28px', display: 'flex', alignItems: 'center' }}>
                {appliedFilter.field !== 'ALL' && (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#e0e7ff', color: '#4338ca', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: '600' }}>
                    Accuracy {appliedFilter.op} {appliedFilter.val}%
                    <button
                      onClick={() => {
                        setFilterVal('');
                        setAppliedFilter({ field: 'ALL', op: '<', val: '' });
                        setFilterError('');
                      }}
                      style={{ background: 'transparent', border: 'none', color: '#4338ca', cursor: 'pointer', padding: '0 2px', fontSize: '16px', lineHeight: 1 }}
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Custom Chart Legend */}
            <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#475569', fontWeight: '500' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <svg width="14" height="14" viewBox="0 0 14 14">
                  <circle cx="7" cy="7" r="6.5" fill="#ef5350" stroke="#e2e8f0" strokeWidth="1" />
                </svg>
                Difference
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '12px', height: '12px', background: '#406bdeff', borderRadius: '50%' }}></div>
                RFID
              </div>
            </div>
          </div>

          <div style={{ height: '250px' }}>
            {(!data || data.length === 0) ? (
              <GlobalEmptyState
                title="No Stores Assigned"
                subtitle="There are currently no active stores assigned to your profile."
                icon={Store}
                iconColor="#3B82F6"
              />
            ) : barChartData.length === 0 ? (
              <SearchEmptyState
                searchFilter={searchStore}
                title={searchStore ? `No Stores Found for "${searchStore}"` : "No Stores Match Criteria"}
                subtitle="Try a different search term or clear your filters."
                onClearSearch={() => { setSearchStore(''); setFilterVal(''); setAppliedFilter({ field: 'ALL', op: '<', val: '' }); }}
              />
            ) : (
              <MemoizedLiveStockChart barChartData={barChartData} onBarClick={handleBarClick} highlightedStore={highlightedStore} />
            )}
          </div>
        </div>

        {/* ROW 3: Coverage Distribution Donut Chart (40% width, positioned left) */}
        <div className="ls-card" style={{ flex: '1 1 330px', padding: '10px', order: 1, minWidth: 0, margin: 0 }}>
          <div className="ls-toolbar-header">
            <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e3a8a', textTransform: 'uppercase', marginRight: '10px' }}>
              COVERAGE DISTRIBUTION SUMMARY
            </h3>
          </div>

          {accuracyPieData.length > 0 && totalPieStores > 0 ? (
            <div className="ls-donut-container" style={{ gap: '14px', flexWrap: 'nowrap' , padding: '2px'}}>

              {/* Left Side: Pie Chart */}
              <div className="ls-donut-wrapper">
                <MemoizedPieChart accuracyPieData={accuracyPieData} />
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                  <div style={{ fontSize: '24px', fontWeight: '700', color: '#0f172a', lineHeight: 1 }}>{totalPieStores}</div>
                  <div style={{ fontSize: '12px', fontWeight: '500', color: '#64748b', marginTop: '6px' }}>Total Stores</div>
                </div>
              </div>

              {/* Right Side: Custom Legend with Progress Bars */}
              <div style={{ flex: 1, minWidth: '150px', maxWidth: '350px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {accuracyPieData.map((entry, idx) => {
                  const percentage = ((entry.value / totalPieStores) * 100).toFixed(2);
                  return (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'nowrap', fontSize: '16px', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600', color: '#475569', whiteSpace: 'nowrap' }}>
                          <div style={{ width: '8px', height: '8px', backgroundColor: entry.fill, borderRadius: '50%', flexShrink: 0 }} />
                          <span>{entry.name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                          <span style={{ fontWeight: '700', color: '#0f172a' }}>{entry.value}</span>
                          <span style={{ color: '#94a3b8', fontSize: '14px', minWidth: '45px', textAlign: 'right' }}>{percentage}%</span>
                        </div>
                      </div>

                      {/* Horizontal Progress Bar */}
                      <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '6px', overflow: 'hidden' }}>
                        <div style={{ width: `${percentage}%`, height: '100%', backgroundColor: entry.fill, borderRadius: '6px' }} />
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          ) : (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: '60px 0', fontSize: '14px' }}>
              No store data available.
            </div>
          )}

          {/* <div style={{ textAlign: 'right', marginTop: '20px' }}>
            <span style={{ fontSize: '14px', fontWeight: '600', color: '#2563eb', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              View Data <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
            </span>
          </div> */}
        </div>

        </div> {/* End Side-by-Side Wrapper */}

      {isViewAllOpen && (
        <LiveStockDetailsModal
          data={data}
          onClose={() => setIsViewAllOpen(false)}
        />
      )}
    </div>
  );
}



