import React, { useMemo, useState } from 'react';
import { RotateCcw, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './ReturnDashboardSection.css';
import { useReturnDashboard } from '../../../hooks/useDashboardData';
import { saveDashboardReturnPoint } from '../../../utils/dashboardNavigationMemory';
import SectionHeader, { DateBadge } from '../../../components/common/SectionHeader';
import InfoNoteToggle from '../../../components/common/InfoNoteToggle';
import CurvedCard from '../../../components/common/CurvedCard';
import KpiCard2 from '../../../components/charts/KpiCard2';
import LiveTickerValue from '../../../components/common/LiveTickerValue';
import GroupedBarChart from '../../../components/charts/GroupedBarChart';
import SemiDonutChart from '../../../components/charts/SemiDonutChart';
import ChartToolbar from '../../../components/common/ChartToolbar';
import CustomDropdown from '../../../components/common/CustomDropdown';
import DashboardShimmer from '../../../components/common/DashboardShimmer';
import NeuromorphicButton from '../../../components/common/NeuromorphicButton';
import { useIsInViewport } from '../../../hooks/useIsInViewport';
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, Cell, LabelList } from 'recharts';
import '../../../components/charts/DashboardSection.css';
import './CycleCountShared.css';

// SVG Icons
const Icons = {
  CornerUpLeft: () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 14 4 9 9 4"></polyline><path d="M20 20v-7a4 4 0 0 0-4-4H4"></path></svg>,
  Barcode: () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5v14M8 5v14M12 5v14M17 5v14M21 5v14"></path></svg>,
  Alert: () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>,
  Percent: () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="5" x2="5" y2="19"></line><circle cx="6.5" cy="6.5" r="2.5"></circle><circle cx="17.5" cy="17.5" r="2.5"></circle></svg>,
};

const VIEW_OPTIONS = [
  { value: 'grouped', label: 'Return vs Encoded' },
  { value: 'pending', label: 'Highest Pending Returns' },
  { value: 'encoding', label: 'Highest Encoding Rates' },
];

const GROUPED_SORT_OPTIONS = [
  { value: 'RETURN_DESC', label: 'Highest Returns' },
  { value: 'ENCODE_DESC', label: 'Highest Encoded' },
];

const PENDING_SORT_OPTIONS = [
  { value: 'PENDING_DESC', label: 'Highest Pending' },
  { value: 'PENDING_ASC', label: 'Lowest Pending' },
];

const ENCODING_SORT_OPTIONS = [
  { value: 'RATE_DESC', label: 'Highest Rate' },
  { value: 'RATE_ASC', label: 'Lowest Rate' },
];

const ReturnVsEncodedTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div style={{ background: 'white', padding: '12px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', minWidth: '160px' }}>
        <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>{data.fullName || data.name}</span>
          {data.name && data.name !== data.fullName && (
            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600, background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', marginLeft: '12px' }}>{data.name}</span>
          )}
        </div>
        <div style={{ fontSize: '13px', color: '#10B981', marginBottom: '4px' }}>Return Qty : <span style={{ fontWeight: 600 }}>{data.Return}</span></div>
        <div style={{ fontSize: '13px', color: '#059669', marginBottom: '8px' }}>Encoded Qty : <span style={{ fontWeight: 600 }}>{data.Encoded}</span></div>
        <div style={{ height: '1px', background: '#f1f5f9', margin: '4px 0 8px 0' }}></div>
        <div style={{ fontSize: '13px', color: '#EF5350' }}>Pending Returns : <span style={{ fontWeight: 600 }}>{data.Difference}</span></div>
      </div>
    );
  }
  return null;
};

const PendingReturnTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div style={{ background: 'white', padding: '12px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', minWidth: '160px' }}>
        <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>{data.fullName || data.name}</span>
          {data.name && data.name !== data.fullName && (
            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600, background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', marginLeft: '12px' }}>{data.name}</span>
          )}
        </div>
        <div style={{ fontSize: '13px', color: '#EF5350' }}>Pending Returns : <span style={{ fontWeight: 600 }}>{data.pending}</span></div>
      </div>
    );
  }
  return null;
};

const CustomYAxisTick = ({ x, y, payload, onClick }) => {
  return (
    <g 
      transform={`translate(${x},${y})`}
      style={{ cursor: 'pointer' }}
      onClick={() => onClick && onClick(payload.value)}
    >
      <text
        x={0}
        y={0}
        dy={4}
        textAnchor="end"
        fill="#2563eb"
        fontSize={13}
        fontWeight="600"
      >
        {String(payload.value || '').toUpperCase()}
        <tspan dx={2} dy={-2} fontSize={10} fill="#2563eb">↗</tspan>
      </text>
    </g>
  );
};

const MemoizedEncodingChart = React.memo(({ data, onBarClick, onAxisClick }) => {
  const [ref, hasBeenVisible] = useIsInViewport();
  const height = Math.max(data.length * 35, 300);
  return (
    <div ref={ref} style={{ flex: 1, minHeight: '275px', position: 'relative' }}>
      {hasBeenVisible && (
        <div style={{ position: 'absolute', inset: 0, overflowY: 'auto', paddingRight: '10px' }}>
          <ResponsiveContainer width="100%" height={height}>
          <BarChart layout="vertical" data={data} margin={{ top: 10, right: 48, left: 0, bottom: 0 }}>
            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(val) => `${val}%`} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={60} axisLine={false} tickLine={false} tick={<CustomYAxisTick onClick={onAxisClick} />} />
            <RechartsTooltip cursor={{ fill: '#f1f5f9' }} content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const data = payload[0].payload;
                return (
                  <div style={{ background: 'white', padding: '12px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>{data.fullName || data.name}</span>
                      {data.name && data.name !== data.fullName && (
                        <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600, background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', marginLeft: '12px' }}>{data.name}</span>
                      )}
                    </div>
                    <div style={{ fontSize: '13px', color: '#10B981' }}>Encode Rate: <span style={{ fontWeight: 600 }}>{data.rate.toFixed(1)}%</span></div>
                  </div>
                );
              }
              return null;
            }} />
            <Bar dataKey="rate" fill="#10B981" radius={[0, 4, 4, 0]} barSize={20} minPointSize={6} isAnimationActive={true} animationDuration={800} onClick={onBarClick ? (data) => onBarClick(data.payload) : undefined} cursor={onBarClick ? 'pointer' : 'default'}>
              <LabelList dataKey="rate" position="right" formatter={(val) => `${val.toFixed(1)}%`} style={{ fontSize: '11px', fontWeight: 600, fill: '#10B981' }} />
            </Bar>
          </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
});

export default function ReturnDashboardSection() {
  const { data, totals, isLoading, error, refresh } = useReturnDashboard();
  const [chartView, setChartView] = React.useState('grouped');
  const [sortBy, setSortBy] = React.useState('RETURN_DESC');

  React.useEffect(() => {
    if (chartView === 'pending') {
      setSortBy('PENDING_DESC');
    } else if (chartView === 'encoding') {
      setSortBy('RATE_DESC');
    } else {
      setSortBy('RETURN_DESC');
    }
  }, [chartView]);

  const activeSortOptions =
    chartView === 'pending'
      ? PENDING_SORT_OPTIONS
      : chartView === 'encoding'
        ? ENCODING_SORT_OPTIONS
        : GROUPED_SORT_OPTIONS;

  // Derived Metrics for Charts & Lists
  const { barData, rankList, encodePercent, totalReturnRaw, encodeRaw, pendingChartData, encodingChartData } = useMemo(() => {
    if (!data || !totals) return { barData: [], rankList: [], encodePercent: 0, totalReturnRaw: 0, encodeRaw: 0, pendingChartData: [], encodingChartData: [] };

    const sortFn = (a, b) => {
      if (sortBy === 'ENCODE_DESC') return Number(b.ENCODE_QTY || 0) - Number(a.ENCODE_QTY || 0);
      if (sortBy === 'PENDING_DESC') return Number(b.DIFFERENCE_QTY || 0) - Number(a.DIFFERENCE_QTY || 0);
      if (sortBy === 'PENDING_ASC') return Number(a.DIFFERENCE_QTY || 0) - Number(b.DIFFERENCE_QTY || 0);
      if (sortBy === 'RATE_DESC' || sortBy === 'RATE_ASC') {
         const rateA = Number(a.RETURN_QTY || 0) > 0 ? (Number(a.ENCODE_QTY || 0)/Number(a.RETURN_QTY || 0)) : 0;
         const rateB = Number(b.RETURN_QTY || 0) > 0 ? (Number(b.ENCODE_QTY || 0)/Number(b.RETURN_QTY || 0)) : 0;
         return sortBy === 'RATE_ASC' ? rateA - rateB : rateB - rateA;
      }
      return Number(b.RETURN_QTY || 0) - Number(a.RETURN_QTY || 0); // default RETURN_DESC
    };

    // 1. Bar Chart Data (Sorted dynamically)
    const sortedData = [...data].sort(sortFn);
    const barData = sortedData.map(row => ({
      name: String(row.Store_Code || row.STORE_CODE || '').toUpperCase(),
      fullName: String(row.STORE_NAME || '').toUpperCase(),
      Return: Number(row.RETURN_QTY || 0),
      Encoded: Number(row.ENCODE_QTY || 0),
      Difference: Number(row.DIFFERENCE_QTY || 0)
    }));

    // 2. Global Breakdown for SemiDonut
    const totalReturnRaw = Number((totals.RETURN_QTY || '0').replace(/,/g, ''));
    const encodeRaw = Number((totals.ENCODE_QTY || '0').replace(/,/g, ''));
    const encodePercent = totalReturnRaw > 0 ? ((encodeRaw / totalReturnRaw) * 100) : 0;

    // 3. Rank List (Stores with Highest Pending/Difference) - Always Top 3 pending
    const rankList = [...data]
      .filter(row => Number(row.DIFFERENCE_QTY || 0) > 0)
      .sort((a, b) => Number(b.DIFFERENCE_QTY || 0) - Number(a.DIFFERENCE_QTY || 0))
      .slice(0, 3)
      .map(row => ({
        ...row,
        STORE_NAME: String(row.STORE_NAME || '').toUpperCase(),
        Store_Code: String(row.Store_Code || row.STORE_CODE || '').toUpperCase()
      }));

    // 4. Pending Returns Chart Data (Include 0s so small bar + 0 always render)
    const pendingChartData = [...data]
      .sort(sortFn)
      .map(row => ({
        name: String(row.Store_Code || row.STORE_CODE || '').toUpperCase(),
        fullName: String(row.STORE_NAME || '').toUpperCase(),
        pending: Number(row.DIFFERENCE_QTY || 0)
      }));

    // 5. Encoding Rates Chart Data (Horizontal)
    const encodingChartData = [...data]
      .sort(sortFn)
      .map(row => {
        const retQ = Number(row.RETURN_QTY || 0);
        const encQ = Number(row.ENCODE_QTY || 0);
        const rate = retQ > 0 ? (encQ / retQ) * 100 : 0;
        return {
          name: String(row.Store_Code || row.STORE_CODE || '').toUpperCase(),
          fullName: String(row.STORE_NAME || '').toUpperCase(),
          rate: rate
        };
      });

    return { barData, rankList, encodePercent, totalReturnRaw, encodeRaw, pendingChartData, encodingChartData };
  }, [data, totals, sortBy]);

  const navigate = useNavigate();

  const handleStoreClick = (storeCode) => {
    const code = typeof storeCode === 'object' ? (storeCode.Store_Code || storeCode.name || storeCode.STORE_CODE) : storeCode;
    saveDashboardReturnPoint('return');
    navigate('/reports/return-details', {
      state: { storeCode: code || '' }
    });
  };

  const handleBarClick = (payload) => {
    saveDashboardReturnPoint('return');
    navigate('/reports/return-reconciliation', {
      state: { storeCode: payload?.name || payload?.Store_Code || payload?.STORE_CODE || '' }
    });
  };

  if (isLoading) return <DashboardShimmer title="Return Dashboard" />;

  if (error) {
    return <div className="ds-error">{error}</div>;
  }

  return (
    <section className="ds-section">
      <SectionHeader 
        title="Return Dashboard" 
        subtitle={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span>Overview of customer return transactions</span>
            <InfoNoteToggle defaultOpen={false}>
              Click on a store code below for RETURN DETAILS REPORT, and on bars for RETURN RECONCILIATION REPORT of that store.
            </InfoNoteToggle>
          </span>
        }
        icon={<RotateCcw size={44} color="#3b82f6" strokeWidth={2.2} />}
        rightContent={<DateBadge />} 
      />

      {/* 1. KPI Row */}
      <div className="cc-kpi-row" style={{ '--kpi-cols': 4 }}>
        {/* <CurvedCard
          title="Total Return Qty"
          value={totals?.RETURN_QTY || '0'}
          waveColor={['#a21caf', '#f6afffff']} // Fuchsia gradient
          icon={<Icons.CornerUpLeft />}
        /> */}
         <KpiCard2
          title="Total Return Qty"
          value={<LiveTickerValue value={totals?.RETURN_QTY || 0} />}
          badgeVariant="success"
          icon={<Icons.Barcode />}
        />
        <KpiCard2
          title="Encoded Qty"
          value={<LiveTickerValue value={totals?.ENCODE_QTY || 0} />}
          badgeVariant="success"
          icon={<Icons.Barcode />}
        />
        <KpiCard2
          title="Pending Returns"
          value={<LiveTickerValue value={totals?.DIFFERENCE_QTY || 0} />}
          badge="Action Needed"
          badgeVariant="danger"
          icon={<Icons.Alert />}
        />
        <KpiCard2
          title="Encoding Rate"
          value={<LiveTickerValue value={encodePercent.toFixed(1)} suffix="%" />}
          badge={encodePercent >= 90 ? "Excellent" : encodePercent >= 70 ? "Good" : "Low"}
          badgeVariant={encodePercent >= 90 ? "success" : encodePercent >= 70 ? "warning" : "danger"}
          icon={<Icons.Percent />}
        />
      </div>

      {/* 2. Charts Row (Bar Chart + SemiDonut Chart) */}
      <div className="ds-charts-row ds-charts-row--2col">
        <div className="ds-card" style={{ height: '359px' }}>
          <ChartToolbar
            leftContent={
              <CustomDropdown
                options={VIEW_OPTIONS}
                value={chartView}
                onChange={setChartView}
                buttonStyle={{ backgroundColor: 'transparent', backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%231e3a8a\' stroke-width=\'3\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e")', backgroundPosition: 'right 4px center', border: 'none', paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: '18px', fontSize: 'inherit', fontWeight: 'inherit', color: 'inherit', boxShadow: 'none', textTransform: 'uppercase', letterSpacing: '0.05em' }}
                menuStyle={{ left: 0, right: 'auto', textTransform: 'none', letterSpacing: 'normal' }}
              />
            }
            rightContent={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CustomDropdown
                  options={activeSortOptions}
                  value={sortBy}
                  onChange={setSortBy}
                  prefix="Sort:"
                  buttonStyle={{ minWidth: 'auto', gap: '8px', height: '28px', display: 'inline-flex', alignItems: 'center' }}
                  menuStyle={{ right: 0, left: 'auto', minWidth: '180px' }}
                />
                <NeuromorphicButton 
                  value="View Report" 
                  icon={<ArrowUpRight size={12} />} 
                  onClick={() => {
                    const defaultStoreCode =
                      (chartView === 'pending' ? pendingChartData?.[0]?.name : chartView === 'encoding' ? encodingChartData?.[0]?.name : barData?.[0]?.name) ||
                      barData?.[0]?.name ||
                      data?.[0]?.Store_Code ||
                      data?.[0]?.STORE_CODE ||
                      data?.[0]?.STORE ||
                      '';
                    saveDashboardReturnPoint('return');
                    navigate('/reports/return-details', {
                      state: { storeCode: defaultStoreCode }
                    });
                  }}
                  style={{ height: '28px', minHeight: '28px', display: 'inline-flex', alignItems: 'center', margin: 0 }}
                  title="View Return Details Report"
                />
              </div>
            }
          />
          <div style={{ flex: 1, minHeight: 0, minWidth: 0, width: '100%', marginTop: '10px', display: 'flex', flexDirection: 'column', position: 'relative' }}>
            
            {/* Custom Sticky Legend */}
            <div style={{ position: 'absolute', top: -5, right: 10, display: 'flex', gap: '16px', zIndex: 10 }}>
              {chartView === 'grouped' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#6EE7B7' }} />
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Encoded Qty</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#10B981' }} />
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Return Qty</span>
                  </div>
                </>
              )}
              {chartView === 'pending' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#EF5350' }} />
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Pending Returns</span>
                </div>
              )}
              {chartView === 'encoding' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#10B981' }} />
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Encode Rate</span>
                </div>
              )}
            </div>

            {chartView === 'grouped' && (
              <div style={{ flex: 1, minHeight: '275px', position: 'relative' }}>
                <div style={{ position: 'absolute', inset: 0, overflowX: 'auto', overflowY: 'hidden' }}>
                  <div style={{ width: barData.length > 14 ? `${barData.length * 64}px` : '100%', minWidth: '100%', height: '100%' }}>
                    <GroupedBarChart
                      data={barData}
                      bars={[
                        { dataKey: 'Return', color: '#10B981', label: 'Return Qty' },
                        { dataKey: 'Encoded', color: '#6EE7B7', label: 'Encoded Qty' }
                      ]}
                      height="100%"
                      hideLegend={true}
                      emptyText=""
                      customTooltip={<ReturnVsEncodedTooltip />}
                      onBarClick={handleBarClick}
                      onAxisClick={handleStoreClick}
                      xAxisFontSize={13}
                      showValues={true}
                      showZeroValues={true}
                    />
                  </div>
                </div>
              </div>
            )}
            {chartView === 'pending' && (
              <div style={{ flex: 1, minHeight: '275px', position: 'relative' }}>
                <div style={{ position: 'absolute', inset: 0, overflowX: 'auto', overflowY: 'hidden' }}>
                  <div style={{ width: pendingChartData.length > 14 ? `${pendingChartData.length * 64}px` : '100%', minWidth: '100%', height: '100%' }}>
                    <GroupedBarChart
                      data={pendingChartData}
                      bars={[
                        { dataKey: 'pending', color: '#EF5350', label: 'Pending Returns' }
                      ]}
                      height="100%"
                      hideLegend={true}
                      emptyText=""
                      customTooltip={<PendingReturnTooltip />}
                      onBarClick={handleBarClick}
                      onAxisClick={handleStoreClick}
                      xAxisFontSize={13}
                      maxBarWidth={34}
                      showValues={true}
                      showZeroValues={true}
                    />
                  </div>
                </div>
              </div>
            )}
            {chartView === 'encoding' && <MemoizedEncodingChart data={encodingChartData} onBarClick={handleBarClick} onAxisClick={handleStoreClick} />}
          </div>
        </div>

        {/* Right: SemiDonut Chart */}
        <div className="ds-card" style={{ display: 'flex', flexDirection: 'column', height: '359px' }}>
          <h3 className="ds-card-title" style={{ color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, fontSize: '15px' }}>Overall Encoding Completion</h3>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>Rate of return items successfully encoded</p>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <SemiDonutChart
              value={encodeRaw}
              maxValue={totalReturnRaw}
              centerLabel="Encoded"
              primaryColor="#10B981"
            />
          </div>
        </div>
      </div>
    </section>
  );
}







