import React, { useMemo, useState } from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Space,
  Typography,
  Button,
  Empty,
  Skeleton,
  Segmented,
  Popconfirm,
  Tooltip,
} from 'antd';
import {
  LineChartOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  DashboardOutlined,
  ColumnHeightOutlined,
  ThunderboltOutlined,
  HeartOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { PhysicalTrendChart } from './PhysicalTrendChart';
import type { PhysicalRecordDto, PlayerDevelopmentSummary } from './types';
import { formatDelta } from './types';
import './PhysicalDevelopment.scss';

const { Text } = Typography;

interface PlayerDevelopmentPanelProps {
  development: PlayerDevelopmentSummary | null;
  loading?: boolean;
  title?: string;
  emptyDescription?: string;
  onRecordNew?: () => void;
  onEditRecord?: (record: PhysicalRecordDto) => void;
  onDeleteRecord?: (record: PhysicalRecordDto) => void;
  canDelete?: boolean;
  embedded?: boolean;
}

export const PlayerDevelopmentPanel: React.FC<PlayerDevelopmentPanelProps> = ({
  development,
  loading = false,
  title = 'Physical Development & Growth Tracking',
  emptyDescription = 'No physical measurements (weight, height, or speed) have been recorded yet.',
  onRecordNew,
  onEditRecord,
  onDeleteRecord,
  canDelete = false,
  embedded = false,
}) => {
  const [metricFilter, setMetricFilter] = useState<'ALL' | 'WEIGHT' | 'HEIGHT' | 'SPEED'>('ALL');

  const filteredRecords = useMemo(() => {
    const list = development?.records || [];
    if (metricFilter === 'WEIGHT') return list.filter((r) => r.weightKg !== null);
    if (metricFilter === 'HEIGHT') return list.filter((r) => r.heightCm !== null);
    if (metricFilter === 'SPEED') return list.filter((r) => r.speedKmh !== null);
    return list;
  }, [development, metricFilter]);

  const columns: ColumnsType<PhysicalRecordDto> = [
    {
      title: 'Date',
      dataIndex: 'recordedDate',
      key: 'recordedDate',
      width: 120,
      render: (date: string) => (
        <Text strong style={{ color: '#0a2240' }}>
          {dayjs(date).format('DD MMM YYYY')}
        </Text>
      ),
    },
    {
      title: 'Weight (kg)',
      dataIndex: 'weightKg',
      key: 'weightKg',
      width: 115,
      align: 'center',
      render: (val: number | null) =>
        val !== null ? (
          <Tag color="blue" style={{ margin: 0, fontWeight: 700 }}>
            {val} kg
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Height (cm)',
      dataIndex: 'heightCm',
      key: 'heightCm',
      width: 115,
      align: 'center',
      render: (val: number | null) =>
        val !== null ? (
          <Tag color="green" style={{ margin: 0, fontWeight: 700 }}>
            {val} cm
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Speed (km/h)',
      dataIndex: 'speedKmh',
      key: 'speedKmh',
      width: 125,
      align: 'center',
      render: (val: number | null) =>
        val !== null ? (
          <Tag color="volcano" style={{ margin: 0, fontWeight: 700 }}>
            {val} km/h
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Recorded By',
      dataIndex: 'recordedByName',
      key: 'recordedByName',
      width: 140,
      render: (name: string) => <Text>{name || 'Academy Coach'}</Text>,
    },
    {
      title: 'Notes',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes: string | null) =>
        notes ? <Text type="secondary">{notes}</Text> : <Text type="secondary">—</Text>,
    },
    ...(onEditRecord || (canDelete && onDeleteRecord)
      ? [
          {
            title: 'Actions',
            key: 'actions',
            width: 96,
            align: 'center' as const,
            fixed: 'right' as const,
            render: (_: any, rec: PhysicalRecordDto) => (
              <Space size={4}>
                {onEditRecord && (
                  <Tooltip title="Edit Measurement">
                    <Button
                      type="text"
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => onEditRecord(rec)}
                    />
                  </Tooltip>
                )}
                {canDelete && onDeleteRecord && (
                  <Popconfirm
                    title="Delete this measurement record?"
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => onDeleteRecord(rec)}
                  >
                    <Tooltip title="Delete Record">
                      <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                    </Tooltip>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]
      : []),
  ];

  const renderDeltaBadge = (change: number | null | undefined, unit: string, label: string) => {
    if (change === null || change === undefined) {
      return <Text type="secondary" style={{ fontSize: 11 }}>{label}: —</Text>;
    }
    const color = change > 0 ? 'green' : change < 0 ? 'volcano' : 'blue';
    return (
      <Space size={4}>
        <Text type="secondary" style={{ fontSize: 11 }}>{label}:</Text>
        <Tag color={color} style={{ margin: 0, fontSize: 11, fontWeight: 600 }}>
          {formatDelta(change, unit)}
        </Tag>
      </Space>
    );
  };

  const bodyContent = loading ? (
    <Skeleton active paragraph={{ rows: 6 }} />
  ) : !development || development.totalRecords === 0 ? (
    <Empty description={emptyDescription} image={Empty.PRESENTED_IMAGE_SIMPLE}>
      {onRecordNew && (
        <Button type="primary" icon={<PlusOutlined />} onClick={onRecordNew}>
          Record First Measurement
        </Button>
      )}
    </Empty>
  ) : (
    <>
      {/* KPI Summary Strip */}
      <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
        <Col xs={12} sm={6}>
          <Card size="small" className="kpi-metric-card kpi-weight">
            <Statistic
              title="Latest Weight"
              value={development.metrics.weight.latest ? development.metrics.weight.latest.value : '—'}
              suffix={development.metrics.weight.latest ? 'kg' : ''}
              valueStyle={{ color: '#0a2240', fontSize: 20, fontWeight: 700 }}
            />
            <div className="kpi-sub-meta">
              {renderDeltaBadge(development.metrics.weight.changeFromBaseline, 'kg', 'Overall')}
            </div>
            {development.metrics.weight.latest && (
              <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>
                {dayjs(development.metrics.weight.latest.date).format('DD MMM YYYY')} ({development.metrics.weight.count} logs)
              </Text>
            )}
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" className="kpi-metric-card kpi-height">
            <Statistic
              title="Latest Height"
              value={development.metrics.height.latest ? development.metrics.height.latest.value : '—'}
              suffix={development.metrics.height.latest ? 'cm' : ''}
              valueStyle={{ color: '#15803d', fontSize: 20, fontWeight: 700 }}
            />
            <div className="kpi-sub-meta">
              {renderDeltaBadge(development.metrics.height.changeFromBaseline, 'cm', 'Overall')}
            </div>
            {development.metrics.height.latest && (
              <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>
                {dayjs(development.metrics.height.latest.date).format('DD MMM YYYY')} ({development.metrics.height.count} logs)
              </Text>
            )}
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" className="kpi-metric-card kpi-speed">
            <Statistic
              title="Latest Speed"
              value={development.metrics.speed.latest ? development.metrics.speed.latest.value : '—'}
              suffix={development.metrics.speed.latest ? 'km/h' : ''}
              valueStyle={{ color: '#d9232a', fontSize: 20, fontWeight: 700 }}
            />
            <div className="kpi-sub-meta">
              {renderDeltaBadge(development.metrics.speed.changeFromBaseline, 'km/h', 'Overall')}
            </div>
            {development.metrics.speed.latest && (
              <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>
                {dayjs(development.metrics.speed.latest.date).format('DD MMM YYYY')} ({development.metrics.speed.count} logs)
              </Text>
            )}
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" className="kpi-metric-card kpi-bmi">
            <Statistic
              title="Computed BMI"
              value={development.latestBmi !== null ? development.latestBmi : '—'}
              prefix={<HeartOutlined style={{ color: '#7c3aed', fontSize: 16 }} />}
              valueStyle={{ color: '#4c1d95', fontSize: 20, fontWeight: 700 }}
            />
            <div className="kpi-sub-meta">
              <Text type="secondary" style={{ fontSize: 11 }}>
                Total Logs: <strong>{development.totalRecords}</strong>
              </Text>
            </div>
            {development.lastRecordedDate && (
              <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>
                Last entry: {dayjs(development.lastRecordedDate).format('DD MMM YYYY')}
              </Text>
            )}
          </Card>
        </Col>
      </Row>

      {/* Independent Metric Trend Charts */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} xl={8}>
          <PhysicalTrendChart
            title="Weight Progression"
            unit="kg"
            accentColor="#0a2240"
            icon={<DashboardOutlined style={{ color: '#0a2240' }} />}
            points={development.series.weight}
            summary={development.metrics.weight}
          />
        </Col>
        <Col xs={24} xl={8}>
          <PhysicalTrendChart
            title="Height Growth"
            unit="cm"
            accentColor="#16a34a"
            icon={<ColumnHeightOutlined style={{ color: '#16a34a' }} />}
            points={development.series.height}
            summary={development.metrics.height}
          />
        </Col>
        <Col xs={24} xl={8}>
          <PhysicalTrendChart
            title="Speed Development"
            unit="km/h"
            accentColor="#d9232a"
            icon={<ThunderboltOutlined style={{ color: '#d9232a' }} />}
            points={development.series.speed}
            summary={development.metrics.speed}
          />
        </Col>
      </Row>

      {/* Chronological Measurement Log */}
      <div className="history-header-bar">
        <Space wrap>
          <Text strong style={{ color: '#0a2240', fontSize: 14 }}>
            Measurement History ({filteredRecords.length})
          </Text>
          {embedded && onRecordNew && (
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={onRecordNew}>
              Record Measurement
            </Button>
          )}
        </Space>
        <Segmented
          size="small"
          value={metricFilter}
          onChange={(val) => setMetricFilter(val as 'ALL' | 'WEIGHT' | 'HEIGHT' | 'SPEED')}
          options={[
            { label: 'All', value: 'ALL' },
            { label: `Weight (${development.metrics.weight.count})`, value: 'WEIGHT' },
            { label: `Height (${development.metrics.height.count})`, value: 'HEIGHT' },
            { label: `Speed (${development.metrics.speed.count})`, value: 'SPEED' },
          ]}
        />
      </div>

      <Table
        columns={columns}
        dataSource={filteredRecords}
        rowKey="id"
        size="small"
        bordered
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        scroll={{ x: 680 }}
        locale={{ emptyText: 'No records match the selected metric filter.' }}
      />
    </>
  );

  if (embedded) {
    return <div className="physical-dev-panel">{bodyContent}</div>;
  }

  return (
    <div className="physical-dev-panel">
      <Card
        className="portal-premium-card"
        title={
          <Space>
            <LineChartOutlined style={{ color: '#0a2240' }} />
            <span>{title}</span>
          </Space>
        }
        extra={
          onRecordNew && (
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={onRecordNew}>
              Record Measurement
            </Button>
          )
        }
      >
        {bodyContent}
      </Card>
    </div>
  );
};
