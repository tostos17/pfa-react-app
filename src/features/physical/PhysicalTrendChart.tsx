import React, { useMemo, useState } from 'react';
import { Card, Empty, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import type { MetricDataPoint, MetricSummary } from './types';
import { formatDelta } from './types';

const { Text } = Typography;

interface PhysicalTrendChartProps {
  title: string;
  unit: string;
  accentColor: string;
  points: MetricDataPoint[];
  summary: MetricSummary;
  icon?: React.ReactNode;
}

const CHART_WIDTH = 420;
const CHART_HEIGHT = 185;
const PAD_LEFT = 42;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 32;

export const PhysicalTrendChart: React.FC<PhysicalTrendChartProps> = ({
  title,
  unit,
  accentColor,
  points,
  summary,
  icon,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradientId = useMemo(
    () => `phys-grad-${title.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    [title]
  );

  const chartData = useMemo(() => {
    if (points.length === 0) return null;

    const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const values = points.map((p) => p.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = rawMax - rawMin;
    const padY = span === 0 ? Math.max(Math.abs(rawMax) * 0.08, 1) : span * 0.18;
    const yMin = Math.max(0, rawMin - padY);
    const yMax = rawMax + padY;
    const ySpan = Math.max(yMax - yMin, 0.01);

    const timestamps = points.map((p) => dayjs(p.date).valueOf());
    const minTs = Math.min(...timestamps);
    const maxTs = Math.max(...timestamps);
    const tsSpan = maxTs - minTs;

    const coords = points.map((pt, idx) => {
      let xRatio: number;
      if (points.length === 1) {
        xRatio = 0.5;
      } else if (tsSpan > 0) {
        xRatio = (timestamps[idx] - minTs) / tsSpan;
      } else {
        xRatio = idx / (points.length - 1);
      }
      const x = PAD_LEFT + xRatio * plotW;
      const y = PAD_TOP + plotH - ((pt.value - yMin) / ySpan) * plotH;
      return { ...pt, x, y };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const baselineY = PAD_TOP + plotH;
    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : '';

    const yTicks = [yMin, yMin + ySpan / 2, yMax].map((val) => ({
      val,
      y: PAD_TOP + plotH - ((val - yMin) / ySpan) * plotH,
    }));

    return { coords, linePath, areaPath, yTicks, baselineY };
  }, [points]);

  const activePoint =
    chartData && hoveredIdx !== null && chartData.coords[hoveredIdx]
      ? chartData.coords[hoveredIdx]
      : null;

  const deltaColor =
    summary.changeFromBaseline === null
      ? 'default'
      : summary.changeFromBaseline > 0
      ? 'green'
      : summary.changeFromBaseline < 0
      ? 'volcano'
      : 'blue';

  return (
    <Card
      size="small"
      className="physical-trend-card"
      style={{ borderTop: `3px solid ${accentColor}` }}
      title={
        <Space size={6}>
          {icon}
          <span style={{ fontWeight: 700, color: '#0a2240' }}>{title}</span>
        </Space>
      }
      extra={
        summary.latest ? (
          <Space size={4}>
            <Text strong style={{ color: accentColor, fontSize: 14 }}>
              {summary.latest.value} {unit}
            </Text>
            {summary.changeFromBaseline !== null && (
              <Tag color={deltaColor} style={{ margin: 0, fontWeight: 600, fontSize: 11 }}>
                {formatDelta(summary.changeFromBaseline, unit)}
              </Tag>
            )}
          </Space>
        ) : (
          <Tag style={{ margin: 0 }}>No data</Tag>
        )
      }
    >
      {!chartData ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`No ${title.toLowerCase()} records logged yet`}
          style={{ margin: '24px 0' }}
        />
      ) : (
        <>
          <div className="trend-svg-wrapper">
            <svg
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              className="trend-svg"
              role="img"
              aria-label={`${title} development trend chart`}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {chartData.yTicks.map((tick, i) => (
                <g key={i}>
                  <line
                    x1={PAD_LEFT}
                    y1={tick.y}
                    x2={CHART_WIDTH - PAD_RIGHT}
                    y2={tick.y}
                    stroke="#e2e8f0"
                    strokeDasharray={i === 0 ? undefined : '3 3'}
                    strokeWidth={1}
                  />
                  <text
                    x={PAD_LEFT - 6}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {tick.val.toFixed(tick.val >= 100 ? 0 : 1)}
                  </text>
                </g>
              ))}

              {/* Area Fill */}
              {chartData.areaPath && (
                <path d={chartData.areaPath} fill={`url(#${gradientId})`} />
              )}

              {/* Trend Polyline */}
              {chartData.coords.length >= 2 && (
                <path
                  d={chartData.linePath}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* X-axis start & end dates */}
              {chartData.coords.length === 1 ? (
                <text
                  x={chartData.coords[0].x}
                  y={CHART_HEIGHT - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                >
                  {dayjs(chartData.coords[0].date).format('DD MMM YYYY')}
                </text>
              ) : (
                <>
                  <text
                    x={PAD_LEFT}
                    y={CHART_HEIGHT - 8}
                    textAnchor="start"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {dayjs(chartData.coords[0].date).format('DD MMM YY')}
                  </text>
                  {chartData.coords.length >= 3 && (
                    <text
                      x={PAD_LEFT + (CHART_WIDTH - PAD_LEFT - PAD_RIGHT) / 2}
                      y={CHART_HEIGHT - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#94a3b8"
                    >
                      {dayjs(chartData.coords[Math.floor(chartData.coords.length / 2)].date).format('DD MMM YY')}
                    </text>
                  )}
                  <text
                    x={CHART_WIDTH - PAD_RIGHT}
                    y={CHART_HEIGHT - 8}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {dayjs(chartData.coords[chartData.coords.length - 1].date).format('DD MMM YY')}
                  </text>
                </>
              )}

              {/* Data Points */}
              {chartData.coords.map((pt, idx) => {
                const isActive = hoveredIdx === idx;
                return (
                  <g
                    key={pt.id}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredIdx(idx)}
                  >
                    <circle cx={pt.x} cy={pt.y} r={11} fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5.5 : 4}
                      fill="#ffffff"
                      stroke={accentColor}
                      strokeWidth={isActive ? 3 : 2.2}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Hover inspection strip */}
            <div className="trend-hover-bar">
              {activePoint ? (
                <span>
                  <strong>{dayjs(activePoint.date).format('DD MMM YYYY')}:</strong>{' '}
                  <span style={{ color: accentColor, fontWeight: 700 }}>
                    {activePoint.value} {unit}
                  </span>
                  {activePoint.notes ? ` • ${activePoint.notes}` : ` • by ${activePoint.recordedByName}`}
                </span>
              ) : summary.count === 1 && summary.baseline ? (
                <span>
                  Baseline recorded on {dayjs(summary.baseline.date).format('DD MMM YYYY')}. Log another record to track progression.
                </span>
              ) : (
                <span>
                  First: <strong>{summary.baseline?.value} {unit}</strong> ({summary.baseline ? dayjs(summary.baseline.date).format('DD MMM YY') : ''})
                  {' • '}Min: <strong>{summary.min}</strong> / Max: <strong>{summary.max} {unit}</strong>
                  {' • '}{summary.count} logs
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
