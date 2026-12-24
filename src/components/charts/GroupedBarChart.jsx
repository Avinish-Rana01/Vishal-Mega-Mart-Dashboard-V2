import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, LabelList
} from 'recharts';
import { useIsInViewport } from '../../hooks/useIsInViewport';

/**
 * GroupedBarChart - A reusable side-by-side bar chart for comparisons.
 *
 * @param {Array} data - Array of objects with at least a `name` key.
 * @param {Array} bars - Array of bar configs: [{ dataKey, color, label }]
 *   Example: [{ dataKey: 'SAP', color: '#6366f1', label: 'SAP Stock' }, { dataKey: 'RFID', color: '#10b981' }]
 * @param {number} height - Height of the chart in px (default 250)
 * @param {boolean} showGrid - Whether to show the grid (default true)
 * @param {boolean} striped - Whether the first bar is striped (default false)
 * @param {Function} tooltipFormatter - Optional custom tooltip value formatter
 * @param {string} emptyText - Text shown when data is empty
 */
export default function GroupedBarChart({
  data = [],
  bars = [],
  height = 250,
  showGrid = true,
  striped = false,
  tooltipFormatter,
  emptyText = 'No data available.',
  onBarClick,
  stacked = false,
  customTooltip,
  maxBarWidth,
  barCategoryGap = '10%',
  barGap = 2,
  hideLegend = false,
  showValues = false,
  showZeroValues = false,
  margin,
  xAxisTickFormatter,
  onAxisClick,
  xAxisFontSize = 11,
  xAxisAngle = 0,
  isAnimationActive = true,
  minPointSize = 4
}) {
  const [containerRef, hasBeenVisible] = useIsInViewport({ threshold: 0.1 });
  const [isMobile, setIsMobile] = React.useState(window.innerWidth <= 767);

  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 767);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const effectiveAngle = (xAxisAngle !== undefined && xAxisAngle !== 0)
    ? xAxisAngle
    : (isMobile ? -35 : 0);

  if (!data || data.length === 0) {
    if (!emptyText) {
      // Allow rendering the empty chart grid/axes with nothing on it
    } else {
      return (
        <div style={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#94a3b8',
          fontSize: '14px',
          background: '#f8fafc',
          borderRadius: '12px',
        }}>
          {emptyText}
        </div>
      );
    }
  }

  return (
    <div ref={containerRef} style={{ width: '100%', height: height }}>
      {hasBeenVisible && (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart 
            data={data || []} 
            margin={
              margin 
                ? { ...margin, bottom: effectiveAngle !== 0 ? Math.max(margin.bottom || 0, 75) : margin.bottom } 
                : { top: 30, right: 0, left: -20, bottom: effectiveAngle !== 0 ? 75 : 0 }
            } 
            barGap={barGap} 
            barCategoryGap={barCategoryGap}
          >
            <defs>
              <pattern id="gchart-stripe" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="rotate(45)">
                <rect width="10" height="10" fill="#f8fafc" />
                <line x1="0" y1="0" x2="0" y2="10" stroke="#cbd5e1" strokeWidth="4" />
              </pattern>
            </defs>

            {showGrid && (
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            )}

            <XAxis
              dataKey="name"
              tick={
                onAxisClick 
                ? (props) => {
                    const { x, y, payload } = props;
                    const textVal = xAxisTickFormatter ? xAxisTickFormatter(payload.value) : (payload.value && payload.value.length > 10 ? payload.value.substring(0, 10) + '…' : payload.value);
                    return (
                      <g 
                        transform={`translate(${x},${y})`}
                        style={{ cursor: 'pointer' }}
                        onClick={() => onAxisClick(payload.value)}
                      >
                        <title>{payload.value}</title>
                        <text
                          x={0} 
                          y={0} 
                          dy={effectiveAngle !== 0 ? 12 : 16}
                          dx={effectiveAngle !== 0 ? -4 : -5}
                          textAnchor={effectiveAngle !== 0 ? 'end' : 'middle'}
                          fill="#2563eb"
                          fontSize={xAxisFontSize}
                          fontWeight="600"
                          transform={effectiveAngle !== 0 ? `rotate(${effectiveAngle})` : ''}
                        >
                          {textVal}
                        </text>
                        <g
                          transform={`translate(${effectiveAngle !== 0 ? 2 : (String(textVal || '').length <= 5 ? 14 : Math.round(String(textVal || '').length * 3.1 + 1))}, ${effectiveAngle !== 0 ? 2 : 6}) scale(0.42)`}
                          stroke="#2563eb"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        >
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" y1="14" x2="21" y2="3" />
                        </g>
                      </g>
                    );
                  }
                : { 
                    fontSize: xAxisFontSize, 
                    fill: '#94a3b8', 
                    angle: effectiveAngle, 
                    textAnchor: effectiveAngle !== 0 ? 'end' : 'middle', 
                    dy: effectiveAngle !== 0 ? 10 : 0 
                  }
              }
              axisLine={false}
              tickLine={false}
              interval={0}
              onClick={onAxisClick ? undefined : undefined}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
            />
            <Tooltip
              cursor={{ fill: 'rgba(241,245,249,0.7)' }}
              content={customTooltip ? customTooltip : undefined}
              contentStyle={customTooltip ? undefined : { borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', fontSize: '13px' }}
              formatter={customTooltip ? undefined : (tooltipFormatter || ((value) => value.toLocaleString('en-IN')))}
            />
            {!hideLegend && <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />}

            {bars.map((bar, idx) => (
              <Bar
                key={bar.dataKey}
                dataKey={bar.dataKey}
                name={bar.label || bar.dataKey}
                stackId={stacked ? "a" : undefined}
                fill={striped && idx === 0 ? 'url(#gchart-stripe)' : bar.color}
                radius={stacked ? 0 : 12}
                barSize={maxBarWidth || (stacked ? 32 : 24)}
                minPointSize={minPointSize}
                isAnimationActive={isAnimationActive}
                onClick={onBarClick ? (data) => onBarClick(data.payload) : undefined}
                cursor={onBarClick ? 'pointer' : 'default'}
              >
                {showValues && (
                  <LabelList 
                    dataKey={bar.dataKey} 
                    position="top" 
                    style={{ fontSize: '11px', fontWeight: 600, fill: bar.color }}
                    formatter={(val) => (val > 0 || showZeroValues) ? Number(val ?? 0).toLocaleString('en-IN') : ''}
                  />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
