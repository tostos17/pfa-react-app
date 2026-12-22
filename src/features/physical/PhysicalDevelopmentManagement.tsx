import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  Row,
  Col,
  Statistic,
  Modal,
  Drawer,
  DatePicker,
  InputNumber,
  Popconfirm,
  Tooltip,
  Tabs,
  Segmented,
  Avatar,
  Alert,
  message,
} from 'antd';
import {
  PlusOutlined,
  TableOutlined,
  SearchOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  LineChartOutlined,
  UserOutlined,
  ClearOutlined,
  DashboardOutlined,
  ColumnHeightOutlined,
  ThunderboltOutlined,
  BankOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { apiClient } from '../../config/axios';
import { extractBackendError } from '../../config/errorExtractor';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import { hasAnyRole } from '../../utils/authRoles';
import { getAuthUser } from '../../utils/authSession';
import { PlayerDevelopmentPanel } from './PlayerDevelopmentPanel';
import { RecordMeasurementDrawer } from './RecordMeasurementDrawer';
import type {
  EligiblePhysicalPlayer,
  PhysicalRecordDto,
  PlayerDevelopmentResponse,
  PlayerProgressOverviewRow,
} from './types';
import { formatDelta } from './types';
import './PhysicalDevelopment.scss';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

type BatchMode = 'ALL' | 'WEIGHT' | 'HEIGHT' | 'SPEED';

interface BatchRowEntry {
  weightKg?: number | null;
  heightCm?: number | null;
  speedKmh?: number | null;
  notes?: string;
}

export const PhysicalDevelopmentManagement: React.FC = () => {
  const { centres, selectedCentreId, setSelectedCentreId, isCrossCentre, userCentreId, userCentreName } = useCentre();
  const currentUser = useMemo(() => getAuthUser(), []);

  const canDelete = useMemo(
    () => hasAnyRole(currentUser?.roles, ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ADMIN', 'DIRECTOR']),
    [currentUser]
  );

  const [activeTab, setActiveTab] = useState<'overview' | 'log'>('overview');
  const [loading, setLoading] = useState(false);

  // Core data
  const [overviewRows, setOverviewRows] = useState<PlayerProgressOverviewRow[]>([]);
  const [logRecords, setLogRecords] = useState<PhysicalRecordDto[]>([]);
  const [eligiblePlayers, setEligiblePlayers] = useState<EligiblePhysicalPlayer[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [metricTypeFilter, setMetricTypeFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);

  // Single Entry / Edit Drawer
  const [entryDrawerOpen, setEntryDrawerOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PhysicalRecordDto | null>(null);
  const [lockedPlayer, setLockedPlayer] = useState<{ id: number; name: string } | null>(null);

  // Player Development Detail Drawer
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedPlayerDev, setSelectedPlayerDev] = useState<PlayerDevelopmentResponse | null>(null);

  // Batch Recording Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchMode, setBatchMode] = useState<BatchMode>('ALL');
  const [batchCentreId, setBatchCentreId] = useState<number | undefined>(undefined);
  const [batchCategory, setBatchCategory] = useState<string>('');
  const [batchDate, setBatchDate] = useState<dayjs.Dayjs>(dayjs());
  const [batchRecorderName, setBatchRecorderName] = useState<string>(
    currentUser?.fullName || currentUser?.username || ''
  );
  const [batchPlayers, setBatchPlayers] = useState<EligiblePhysicalPlayer[]>([]);
  const [loadingBatchPlayers, setLoadingBatchPlayers] = useState(false);
  const [batchMap, setBatchMap] = useState<Record<number, BatchRowEntry>>({});
  const [submittingBatch, setSubmittingBatch] = useState(false);

  const effectiveCentreId = isCrossCentre ? selectedCentreId ?? undefined : userCentreId ?? undefined;

  const fetchCategories = useCallback(async () => {
    try {
      const res = await apiClient.get('/categories');
      const list = Array.isArray(res.data?.body) ? res.data.body : Array.isArray(res.data) ? res.data : [];
      setCategories(list.map((c: any) => c.name).filter(Boolean));
    } catch {
      setCategories(['U10', 'U13', 'U15']);
    }
  }, []);

  const fetchEligiblePlayers = useCallback(async () => {
    setLoadingPlayers(true);
    try {
      const params: any = {};
      if (effectiveCentreId) params.centreId = effectiveCentreId;
      const res = await apiClient.get('/physical-metrics/eligible-players', { params });
      setEligiblePlayers(Array.isArray(res.data?.body) ? res.data.body : []);
    } catch (err) {
      try {
        const params: any = {};
        if (effectiveCentreId) params.centreId = effectiveCentreId;
        const fallbackRes = await apiClient.get('/assessments/eligible-players', { params });
        const fallbackList = Array.isArray(fallbackRes.data?.body) ? fallbackRes.data.body : [];
        setEligiblePlayers(
          fallbackList.map((p: any) => ({
            ...p,
            latestWeightKg: null,
            latestHeightCm: null,
            latestSpeedKmh: null,
            lastRecordedDate: null,
          }))
        );
      } catch {
        setEligiblePlayers([]);
        message.error(extractBackendError(err).message || 'Failed to load eligible players.');
      }
    } finally {
      setLoadingPlayers(false);
    }
  }, [effectiveCentreId]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const overviewParams: any = {};
      const logParams: any = {};

      if (effectiveCentreId) {
        overviewParams.centreId = effectiveCentreId;
        logParams.centreId = effectiveCentreId;
      }
      if (categoryFilter) {
        overviewParams.category = categoryFilter;
        logParams.category = categoryFilter;
      }
      if (searchQuery.trim()) {
        overviewParams.search = searchQuery.trim();
        logParams.search = searchQuery.trim();
      }
      if (metricTypeFilter && metricTypeFilter !== 'ALL') {
        logParams.metricType = metricTypeFilter;
      }
      if (dateRange && dateRange[0] && dateRange[1]) {
        logParams.dateFrom = dateRange[0].format('YYYY-MM-DD');
        logParams.dateTo = dateRange[1].format('YYYY-MM-DD');
      }

      const [overviewRes, logRes] = await Promise.all([
        apiClient.get('/physical-metrics/overview', { params: overviewParams }),
        apiClient.get('/physical-metrics', { params: logParams }),
      ]);

      setOverviewRows(Array.isArray(overviewRes.data?.body) ? overviewRes.data.body : []);
      setLogRecords(Array.isArray(logRes.data?.body) ? logRes.data.body : []);
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to load physical development data.');
    } finally {
      setLoading(false);
    }
  }, [effectiveCentreId, categoryFilter, searchQuery, metricTypeFilter, dateRange]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchEligiblePlayers();
  }, [fetchEligiblePlayers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const openPlayerDetailDrawer = async (playerIdentifier: number | string) => {
    setDetailDrawerOpen(true);
    setDetailLoading(true);
    try {
      const res = await apiClient.get(`/physical-metrics/player/${playerIdentifier}`);
      setSelectedPlayerDev(res.data?.body ?? null);
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to load player development timeline.');
      setSelectedPlayerDev(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshAllAndActiveDetail = async () => {
    await Promise.all([fetchData(), fetchEligiblePlayers()]);
    if (detailDrawerOpen && selectedPlayerDev?.player?.id) {
      try {
        const res = await apiClient.get(`/physical-metrics/player/${selectedPlayerDev.player.id}`);
        setSelectedPlayerDev(res.data?.body ?? null);
      } catch {
        // ignore secondary refresh error
      }
    }
  };

  const handleDeleteRecord = async (record: PhysicalRecordDto) => {
    try {
      await apiClient.delete(`/physical-metrics/${record.id}`);
      message.success('Measurement record deleted.');
      await refreshAllAndActiveDetail();
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to delete measurement record.');
    }
  };

  // Batch modal helpers
  const loadBatchPlayers = useCallback(async (cId?: number, cat?: string) => {
    setLoadingBatchPlayers(true);
    try {
      const params: any = {};
      if (cId) params.centreId = cId;
      if (cat) params.category = cat;
      const res = await apiClient.get('/physical-metrics/eligible-players', { params });
      setBatchPlayers(Array.isArray(res.data?.body) ? res.data.body : []);
    } catch (err) {
      try {
        const params: any = {};
        if (cId) params.centreId = cId;
        if (cat) params.category = cat;
        const fallbackRes = await apiClient.get('/assessments/eligible-players', { params });
        const fallbackList = Array.isArray(fallbackRes.data?.body) ? fallbackRes.data.body : [];
        setBatchPlayers(
          fallbackList.map((p: any) => ({
            ...p,
            latestWeightKg: null,
            latestHeightCm: null,
            latestSpeedKmh: null,
            lastRecordedDate: null,
          }))
        );
      } catch {
        setBatchPlayers([]);
        message.error(extractBackendError(err).message || 'Failed to load players for batch entry.');
      }
    } finally {
      setLoadingBatchPlayers(false);
    }
  }, []);

  const openBatchModal = () => {
    const initialCentre = isCrossCentre ? selectedCentreId ?? undefined : userCentreId ?? undefined;
    setBatchCentreId(initialCentre);
    setBatchCategory(categoryFilter || '');
    setBatchDate(dayjs());
    setBatchMode('ALL');
    setBatchMap({});
    setBatchModalOpen(true);
    loadBatchPlayers(initialCentre, categoryFilter || '');
  };

  const updateBatchCell = (playerId: number, field: keyof BatchRowEntry, value: any) => {
    setBatchMap((prev) => ({
      ...prev,
      [playerId]: {
        ...(prev[playerId] || {}),
        [field]: value,
      },
    }));
  };

  const readyBatchEntries = useMemo(() => {
    return Object.entries(batchMap)
      .map(([pid, vals]) => ({
        playerId: Number(pid),
        weightKg: vals.weightKg !== undefined && vals.weightKg !== null ? Number(vals.weightKg) : null,
        heightCm: vals.heightCm !== undefined && vals.heightCm !== null ? Number(vals.heightCm) : null,
        speedKmh: vals.speedKmh !== undefined && vals.speedKmh !== null ? Number(vals.speedKmh) : null,
        notes: vals.notes?.trim() || null,
      }))
      .filter((e) => e.weightKg !== null || e.heightCm !== null || e.speedKmh !== null);
  }, [batchMap]);

  const handleSubmitBatch = async () => {
    if (readyBatchEntries.length === 0) {
      message.warning('Enter at least one measurement (weight, height, or speed) for at least one player.');
      return;
    }
    setSubmittingBatch(true);
    try {
      await apiClient.post('/physical-metrics/batch', {
        recordedDate: batchDate.format('YYYY-MM-DD'),
        recordedByName: batchRecorderName?.trim() || undefined,
        entries: readyBatchEntries,
      });
      message.success(`Recorded measurements for ${readyBatchEntries.length} player(s).`);
      setBatchModalOpen(false);
      await refreshAllAndActiveDetail();
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to save batch measurements.');
    } finally {
      setSubmittingBatch(false);
    }
  };

  // KPIs
  const kpis = useMemo(() => {
    const trackedPlayers = overviewRows.filter((r) => r.totalRecords > 0).length;
    const weightCount = logRecords.filter((r) => r.weightKg !== null).length;
    const heightCount = logRecords.filter((r) => r.heightCm !== null).length;
    const speedCount = logRecords.filter((r) => r.speedKmh !== null).length;
    return {
      totalLogs: logRecords.length,
      trackedPlayers,
      totalPlayers: overviewRows.length,
      weightCount,
      heightCount,
      speedCount,
    };
  }, [overviewRows, logRecords]);

  const renderMetricOverviewCell = (
    metric: PlayerProgressOverviewRow['weight'],
    unit: string,
    tagColor: string
  ) => {
    if (!metric.latest) {
      return <Text type="secondary">—</Text>;
    }
    const delta = metric.changeFromBaseline;
    const deltaColor = delta === null ? 'default' : delta > 0 ? 'green' : delta < 0 ? 'volcano' : 'blue';
    return (
      <div className="metric-cell">
        <Tag color={tagColor} style={{ margin: 0, fontWeight: 700 }}>
          {metric.latest.value} {unit}
        </Tag>
        {delta !== null ? (
          <Tag color={deltaColor} className="metric-delta" style={{ margin: 0 }}>
            {formatDelta(delta, unit)}
          </Tag>
        ) : (
          <Text type="secondary" style={{ fontSize: 10.5 }}>
            {dayjs(metric.latest.date).format('DD MMM YY')}
          </Text>
        )}
      </div>
    );
  };

  const overviewColumns: ColumnsType<PlayerProgressOverviewRow> = [
    {
      title: 'Player',
      key: 'player',
      fixed: 'left',
      width: 220,
      render: (_, row) => (
        <Space>
          <Avatar src={row.passportUrl} icon={<UserOutlined />} size={34} />
          <div>
            <Text strong style={{ display: 'block', color: '#0a2240' }}>
              {row.playerName}
            </Text>
            <Space size={4}>
              <Tag color="purple" style={{ margin: 0, fontSize: 10.5 }}>
                {row.category}
              </Tag>
              {row.centreName && (
                <Tag
                  color={getCentreTagColor(row.centreCode || row.centreName)}
                  style={{ margin: 0, fontSize: 10.5 }}
                >
                  {row.centreCode || row.centreName}
                </Tag>
              )}
            </Space>
          </div>
        </Space>
      ),
    },
    {
      title: 'Weight (Latest / Δ)',
      key: 'weight',
      align: 'center',
      width: 145,
      render: (_, row) => renderMetricOverviewCell(row.weight, 'kg', 'blue'),
    },
    {
      title: 'Height (Latest / Δ)',
      key: 'height',
      align: 'center',
      width: 145,
      render: (_, row) => renderMetricOverviewCell(row.height, 'cm', 'green'),
    },
    {
      title: 'Speed (Latest / Δ)',
      key: 'speed',
      align: 'center',
      width: 150,
      render: (_, row) => renderMetricOverviewCell(row.speed, 'km/h', 'volcano'),
    },
    {
      title: 'BMI',
      dataIndex: 'latestBmi',
      key: 'latestBmi',
      align: 'center',
      width: 85,
      render: (bmi: number | null) => (bmi !== null ? <Text strong>{bmi}</Text> : <Text type="secondary">—</Text>),
    },
    {
      title: 'Logs / Last Date',
      key: 'logs',
      align: 'center',
      width: 135,
      render: (_, row) => (
        <div>
          <Text strong>{row.totalRecords} log{row.totalRecords === 1 ? '' : 's'}</Text>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {row.lastRecordedDate ? dayjs(row.lastRecordedDate).format('DD MMM YYYY') : 'Not measured'}
          </div>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'center',
      fixed: 'right',
      width: 185,
      render: (_, row) => (
        <Space size={4}>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<LineChartOutlined />}
            onClick={() => openPlayerDetailDrawer(row.playerDbId)}
          >
            Progress
          </Button>
          <Tooltip title={`Record measurement for ${row.playerName}`}>
            <Button
              size="small"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingRecord(null);
                setLockedPlayer({ id: row.playerDbId, name: row.playerName });
                setEntryDrawerOpen(true);
              }}
            >
              Log
            </Button>
          </Tooltip>
        </Space>
      ),
    },
  ];

  const logColumns: ColumnsType<PhysicalRecordDto> = [
    {
      title: 'Date',
      dataIndex: 'recordedDate',
      key: 'recordedDate',
      width: 120,
      render: (date: string) => <Text strong>{dayjs(date).format('DD MMM YYYY')}</Text>,
    },
    {
      title: 'Player',
      key: 'player',
      width: 200,
      render: (_, rec) => (
        <div>
          <a
            onClick={() => rec.playerDbId && openPlayerDetailDrawer(rec.playerDbId)}
            style={{ fontWeight: 600, color: '#0a2240', cursor: 'pointer' }}
          >
            {rec.playerName}
          </a>
          <div style={{ marginTop: 2 }}>
            <Tag color="purple" style={{ margin: '0 4px 0 0', fontSize: 10.5 }}>
              {rec.category}
            </Tag>
            {rec.centreName && (
              <Tag
                color={getCentreTagColor(rec.centreCode || rec.centreName)}
                style={{ margin: 0, fontSize: 10.5 }}
              >
                {rec.centreCode || rec.centreName}
              </Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Weight (kg)',
      dataIndex: 'weightKg',
      key: 'weightKg',
      align: 'center',
      width: 115,
      render: (v: number | null) =>
        v !== null ? (
          <Tag color="blue" style={{ margin: 0, fontWeight: 700 }}>
            {v} kg
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Height (cm)',
      dataIndex: 'heightCm',
      key: 'heightCm',
      align: 'center',
      width: 115,
      render: (v: number | null) =>
        v !== null ? (
          <Tag color="green" style={{ margin: 0, fontWeight: 700 }}>
            {v} cm
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Speed (km/h)',
      dataIndex: 'speedKmh',
      key: 'speedKmh',
      align: 'center',
      width: 120,
      render: (v: number | null) =>
        v !== null ? (
          <Tag color="volcano" style={{ margin: 0, fontWeight: 700 }}>
            {v} km/h
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Recorded By',
      dataIndex: 'recordedByName',
      key: 'recordedByName',
      width: 135,
    },
    {
      title: 'Notes',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes: string | null) => notes || <Text type="secondary">—</Text>,
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'center',
      fixed: 'right',
      width: 110,
      render: (_, rec) => (
        <Space size={4}>
          <Tooltip title="Edit Record">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => {
                setLockedPlayer(null);
                setEditingRecord(rec);
                setEntryDrawerOpen(true);
              }}
            />
          </Tooltip>
          {canDelete && (
            <Popconfirm
              title="Delete this physical measurement record?"
              okText="Delete"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDeleteRecord(rec)}
            >
              <Tooltip title="Delete Record">
                <Button type="text" danger size="small" icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const batchColumns: ColumnsType<EligiblePhysicalPlayer> = [
    {
      title: 'Player',
      key: 'player',
      width: 195,
      fixed: 'left',
      render: (_, p) => (
        <div>
          <Text strong style={{ display: 'block' }}>{p.fullName}</Text>
          <Space size={4}>
            <Tag color="purple" style={{ margin: 0, fontSize: 10 }}>{p.category}</Tag>
            {p.lastRecordedDate && (
              <Text type="secondary" style={{ fontSize: 10.5 }}>
                Last: {dayjs(p.lastRecordedDate).format('DD MMM')}
              </Text>
            )}
          </Space>
        </div>
      ),
    },
    ...(batchMode === 'ALL' || batchMode === 'WEIGHT'
      ? [
          {
            title: 'Weight (kg)',
            key: 'weightKg',
            width: 135,
            render: (_: any, p: EligiblePhysicalPlayer) => (
              <div>
                <InputNumber
                  size="small"
                  style={{ width: '100%' }}
                  min={1}
                  max={250}
                  step={0.1}
                  precision={2}
                  placeholder={p.latestWeightKg !== null ? `Prev: ${p.latestWeightKg}` : 'kg'}
                  value={batchMap[p.id]?.weightKg ?? null}
                  onChange={(v) => updateBatchCell(p.id, 'weightKg', v)}
                />
              </div>
            ),
          },
        ]
      : []),
    ...(batchMode === 'ALL' || batchMode === 'HEIGHT'
      ? [
          {
            title: 'Height (cm)',
            key: 'heightCm',
            width: 135,
            render: (_: any, p: EligiblePhysicalPlayer) => (
              <InputNumber
                size="small"
                style={{ width: '100%' }}
                min={40}
                max={260}
                step={0.5}
                precision={2}
                placeholder={p.latestHeightCm !== null ? `Prev: ${p.latestHeightCm}` : 'cm'}
                value={batchMap[p.id]?.heightCm ?? null}
                onChange={(v) => updateBatchCell(p.id, 'heightCm', v)}
              />
            ),
          },
        ]
      : []),
    ...(batchMode === 'ALL' || batchMode === 'SPEED'
      ? [
          {
            title: 'Speed (km/h)',
            key: 'speedKmh',
            width: 135,
            render: (_: any, p: EligiblePhysicalPlayer) => (
              <InputNumber
                size="small"
                style={{ width: '100%' }}
                min={1}
                max={50}
                step={0.1}
                precision={2}
                placeholder={p.latestSpeedKmh !== null ? `Prev: ${p.latestSpeedKmh}` : 'km/h'}
                value={batchMap[p.id]?.speedKmh ?? null}
                onChange={(v) => updateBatchCell(p.id, 'speedKmh', v)}
              />
            ),
          },
        ]
      : []),
    {
      title: 'Notes',
      key: 'notes',
      render: (_, p) => (
        <Input
          size="small"
          placeholder="Optional note"
          value={batchMap[p.id]?.notes ?? ''}
          onChange={(e) => updateBatchCell(p.id, 'notes', e.target.value)}
        />
      ),
    },
  ];

  return (
    <div className="physical-page-root">
      {/* Page Header */}
      <div className="physical-page-header">
        <div>
          <Title level={2} style={{ margin: 0, color: '#0a2240' }}>
            <LineChartOutlined style={{ marginRight: 10, color: '#d9232a' }} />
            Player Physical Development
          </Title>
          <Text type="secondary">
            Record periodic Weight (kg), Height (cm), and Speed (km/h) measurements independently or together to track player growth over time.
          </Text>
        </div>

        <Space wrap>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingRecord(null);
              setLockedPlayer(null);
              if (eligiblePlayers.length === 0) {
                fetchEligiblePlayers();
              }
              setEntryDrawerOpen(true);
            }}
          >
            Record Measurement
          </Button>
          <Button icon={<TableOutlined />} onClick={openBatchModal}>
            Batch Recording Sheet
          </Button>
          <Button icon={<ReloadOutlined />} onClick={fetchData} loading={loading}>
            Refresh
          </Button>
        </Space>
      </div>

      {/* KPI Strip */}
      <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card kpi-navy">
            <Statistic
              title="Players Tracked"
              value={kpis.trackedPlayers}
              suffix={`/ ${kpis.totalPlayers}`}
              prefix={<UserOutlined style={{ color: '#0a2240' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card kpi-navy">
            <Statistic
              title="Weight Logs"
              value={kpis.weightCount}
              prefix={<DashboardOutlined style={{ color: '#0a2240' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card kpi-emerald">
            <Statistic
              title="Height Logs"
              value={kpis.heightCount}
              prefix={<ColumnHeightOutlined style={{ color: '#16a34a' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="kpi-card kpi-crimson">
            <Statistic
              title="Speed Logs"
              value={kpis.speedCount}
              prefix={<ThunderboltOutlined style={{ color: '#d9232a' }} />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Bar */}
      <Card size="small" className="filter-bar-card" style={{ marginBottom: 18 }}>
        <Space wrap size="middle" style={{ width: '100%' }}>
          <Input
            placeholder="Search player, ID, recorder, or note..."
            prefix={<SearchOutlined />}
            allowClear
            style={{ width: 250 }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {isCrossCentre ? (
            <Select
              allowClear
              placeholder="All Centres"
              style={{ width: 180 }}
              value={selectedCentreId ?? undefined}
              onChange={(val) => setSelectedCentreId(val ?? null)}
              options={centres.map((c) => ({ value: c.id, label: c.name }))}
            />
          ) : (
            userCentreName && (
              <Tag color={getCentreTagColor(userCentreName)} icon={<BankOutlined />}>
                {userCentreName}
              </Tag>
            )
          )}

          <Select
            allowClear
            placeholder="All Categories"
            style={{ width: 150 }}
            value={categoryFilter || undefined}
            onChange={(val) => setCategoryFilter(val || '')}
            options={categories.map((c) => ({ value: c, label: c }))}
          />

          {activeTab === 'log' && (
            <>
              <Select
                style={{ width: 155 }}
                value={metricTypeFilter}
                onChange={setMetricTypeFilter}
                options={[
                  { value: 'ALL', label: 'All Metrics' },
                  { value: 'WEIGHT', label: 'Has Weight' },
                  { value: 'HEIGHT', label: 'Has Height' },
                  { value: 'SPEED', label: 'Has Speed' },
                ]}
              />
              <RangePicker
                value={dateRange}
                onChange={(vals) =>
                  setDateRange(vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null)
                }
              />
            </>
          )}

          {(searchQuery || categoryFilter || metricTypeFilter !== 'ALL' || dateRange) && (
            <Button
              icon={<ClearOutlined />}
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('');
                setMetricTypeFilter('ALL');
                setDateRange(null);
              }}
            >
              Clear
            </Button>
          )}
        </Space>
      </Card>

      {/* Main Content Tabs */}
      <Card className="physical-content-card">
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'overview' | 'log')}
          items={[
            {
              key: 'overview',
              label: `Player Progress Overview (${overviewRows.length})`,
              children: (
                <Table
                  columns={overviewColumns}
                  dataSource={overviewRows}
                  rowKey="playerDbId"
                  loading={loading}
                  size="small"
                  bordered
                  scroll={{ x: 960 }}
                  pagination={{ pageSize: 12, showSizeChanger: true }}
                />
              ),
            },
            {
              key: 'log',
              label: `Measurement Log (${logRecords.length})`,
              children: (
                <Table
                  columns={logColumns}
                  dataSource={logRecords}
                  rowKey="id"
                  loading={loading}
                  size="small"
                  bordered
                  scroll={{ x: 960 }}
                  pagination={{ pageSize: 15, showSizeChanger: true }}
                />
              ),
            },
          ]}
        />
      </Card>

      {/* Single Record / Edit Drawer */}
      <RecordMeasurementDrawer
        open={entryDrawerOpen}
        onClose={() => {
          setEntryDrawerOpen(false);
          setEditingRecord(null);
          setLockedPlayer(null);
        }}
        onSuccess={async () => {
          setEntryDrawerOpen(false);
          setEditingRecord(null);
          setLockedPlayer(null);
          await refreshAllAndActiveDetail();
        }}
        editingRecord={editingRecord}
        lockedPlayer={lockedPlayer}
        eligiblePlayers={eligiblePlayers}
        loadingPlayers={loadingPlayers}
      />

      {/* Player Development Detail Drawer */}
      <Drawer
        title={
          selectedPlayerDev ? (
            <Space>
              <Avatar src={selectedPlayerDev.player.passportUrl} icon={<UserOutlined />} />
              <div>
                <div style={{ fontWeight: 700, color: '#0a2240' }}>
                  {selectedPlayerDev.player.playerName} — Physical Development
                </div>
                <Space size={4}>
                  <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                    {selectedPlayerDev.player.category}
                  </Tag>
                  {selectedPlayerDev.player.centreName && (
                    <Tag
                      color={getCentreTagColor(
                        selectedPlayerDev.player.centreCode || selectedPlayerDev.player.centreName
                      )}
                      style={{ margin: 0, fontSize: 11 }}
                    >
                      {selectedPlayerDev.player.centreName}
                    </Tag>
                  )}
                </Space>
              </div>
            </Space>
          ) : (
            'Player Physical Development'
          )
        }
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        width={1020}
        destroyOnClose
        extra={
          selectedPlayerDev && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingRecord(null);
                setLockedPlayer({
                  id: selectedPlayerDev.player.id,
                  name: selectedPlayerDev.player.playerName,
                });
                setEntryDrawerOpen(true);
              }}
            >
              Record Measurement
            </Button>
          )
        }
      >
        <PlayerDevelopmentPanel
          embedded
          development={selectedPlayerDev}
          loading={detailLoading}
          canDelete={canDelete}
          onRecordNew={
            selectedPlayerDev
              ? () => {
                  setEditingRecord(null);
                  setLockedPlayer({
                    id: selectedPlayerDev.player.id,
                    name: selectedPlayerDev.player.playerName,
                  });
                  setEntryDrawerOpen(true);
                }
              : undefined
          }
          onEditRecord={(rec) => {
            setLockedPlayer(null);
            setEditingRecord(rec);
            setEntryDrawerOpen(true);
          }}
          onDeleteRecord={handleDeleteRecord}
        />
      </Drawer>

      {/* Batch Recording Modal */}
      <Modal
        title="Batch Physical Measurement Sheet"
        open={batchModalOpen}
        onCancel={() => setBatchModalOpen(false)}
        width={960}
        okText={`Save ${readyBatchEntries.length} Player Record(s)`}
        okButtonProps={{ disabled: readyBatchEntries.length === 0, loading: submittingBatch }}
        onOk={handleSubmitBatch}
        destroyOnClose
      >
        <div className="batch-mode-banner">
          Choose a measurement focus below (e.g., <strong>Weight Only</strong> on weigh-in day or{' '}
          <strong>Speed Only</strong> on sprint day), or leave on <strong>All Metrics</strong> to enter any combination.
          Rows left blank are automatically skipped.
        </div>

        <Space wrap style={{ marginBottom: 14, width: '100%', justifyContent: 'space-between' }}>
          <Space wrap>
            <DatePicker
              value={batchDate}
              onChange={(d) => d && setBatchDate(d)}
              format="YYYY-MM-DD"
            />
            {isCrossCentre && (
              <Select
                allowClear
                placeholder="All Centres"
                style={{ width: 170 }}
                value={batchCentreId}
                onChange={(val) => {
                  setBatchCentreId(val);
                  loadBatchPlayers(val, batchCategory);
                }}
                options={centres.map((c) => ({ value: c.id, label: c.name }))}
              />
            )}
            <Select
              allowClear
              placeholder="All Categories"
              style={{ width: 140 }}
              value={batchCategory || undefined}
              onChange={(val) => {
                const next = val || '';
                setBatchCategory(next);
                loadBatchPlayers(batchCentreId, next);
              }}
              options={categories.map((c) => ({ value: c, label: c }))}
            />
            <Input
              style={{ width: 170 }}
              placeholder="Recorded By"
              value={batchRecorderName}
              onChange={(e) => setBatchRecorderName(e.target.value)}
            />
          </Space>

          <Segmented
            value={batchMode}
            onChange={(val) => setBatchMode(val as BatchMode)}
            options={[
              { label: 'All Metrics', value: 'ALL' },
              { label: 'Weight Only', value: 'WEIGHT' },
              { label: 'Height Only', value: 'HEIGHT' },
              { label: 'Speed Only', value: 'SPEED' },
            ]}
          />
        </Space>

        {readyBatchEntries.length > 0 && (
          <Alert
            type="success"
            showIcon
            style={{ marginBottom: 12 }}
            message={`${readyBatchEntries.length} player(s) ready to save on ${batchDate.format('YYYY-MM-DD')}`}
          />
        )}

        <Table
          columns={batchColumns}
          dataSource={batchPlayers}
          rowKey="id"
          loading={loadingBatchPlayers}
          size="small"
          bordered
          pagination={false}
          scroll={{ y: 380, x: 640 }}
          locale={{ emptyText: 'No active players match the selected centre/category.' }}
        />
      </Modal>
    </div>
  );
};
