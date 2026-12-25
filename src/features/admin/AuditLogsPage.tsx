import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  AuditOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DownloadOutlined,
  EyeOutlined,
  FilterOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCentre } from '../../context/CentreContext';
import { extractBackendError } from '../../config/errorExtractor';
import {
  exportAuditLogsCsv,
  fetchAuditLogs,
  fetchAuditLogSummary,
  type AuditLogDto,
  type AuditLogSummary,
} from './auditLogApi';
import './AuditLogsPage.scss';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const ROLE_OPTIONS = ['ADMIN', 'DIRECTOR', 'COACH', 'PARENT', 'PLAYER', 'ANONYMOUS'];

const DEFAULT_MODULES = [
  'AUTH',
  'SECURITY',
  'STAFF',
  'PLAYERS',
  'PLAYER_CV',
  'PARENTS',
  'ONBOARDING',
  'CONSENT_FORMS',
  'FINANCE',
  'EXPENSES',
  'CALENDAR',
  'CENTRES',
  'ASSESSMENTS',
  'PHYSICAL_METRICS',
  'TRAINING',
  'ATTENDANCE',
  'MATCHES',
  'INFORMATION_HUB',
  'CAROUSEL',
  'TESTIMONIALS',
];

const ROLE_COLORS: Record<string, string> = {
  ADMIN: 'volcano',
  DIRECTOR: 'gold',
  COACH: 'purple',
  PARENT: 'blue',
  PLAYER: 'green',
  ANONYMOUS: 'default',
};

const SEVERITY_COLORS: Record<string, string> = {
  INFO: 'default',
  WARNING: 'orange',
  CRITICAL: 'red',
};

const formatEnumLabel = (value: string): string =>
  value
    .toLowerCase()
    .split('_')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
    .join(' ');

export const AuditLogsPage: React.FC = () => {
  const { centres } = useCentre();

  const [summaryDays, setSummaryDays] = useState<number>(30);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [exporting, setExporting] = useState<boolean>(false);

  const [searchInput, setSearchInput] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string | undefined>(undefined);
  const [moduleFilter, setModuleFilter] = useState<string | undefined>(undefined);
  const [actionFilter, setActionFilter] = useState<string | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [severityFilter, setSeverityFilter] = useState<string | undefined>(undefined);
  const [centreFilter, setCentreFilter] = useState<number | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

  const centreNameMap = useMemo(() => {
    const map = new Map<number, string>();
    centres.forEach((c) => map.set(Number(c.id), c.name));
    return map;
  }, [centres]);

  const dateFrom = dateRange?.[0] ? dateRange[0].format('YYYY-MM-DD') : undefined;
  const dateTo = dateRange?.[1] ? dateRange[1].format('YYYY-MM-DD') : undefined;

  const summaryRequestKey = `${summaryDays}|${refreshTick}`;
  const [summaryState, setSummaryState] = useState<{
    requestKey: string;
    data: AuditLogSummary | null;
  }>({ requestKey: '', data: null });

  const logsRequestKey = [
    searchTerm,
    roleFilter ?? '',
    moduleFilter ?? '',
    actionFilter ?? '',
    statusFilter ?? '',
    severityFilter ?? '',
    centreFilter ?? '',
    dateFrom ?? '',
    dateTo ?? '',
    page,
    pageSize,
    refreshTick,
  ].join('|');

  const [logsState, setLogsState] = useState<{
    requestKey: string;
    logs: AuditLogDto[];
    total: number;
  }>({ requestKey: '', logs: [], total: 0 });

  useEffect(() => {
    let cancelled = false;
    fetchAuditLogSummary(summaryDays)
      .then((res) => {
        if (!cancelled) {
          setSummaryState({ requestKey: summaryRequestKey, data: res });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSummaryState({ requestKey: summaryRequestKey, data: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [summaryDays, summaryRequestKey]);

  useEffect(() => {
    let cancelled = false;
    fetchAuditLogs({
      search: searchTerm,
      role: roleFilter,
      module: moduleFilter,
      action: actionFilter,
      status: statusFilter,
      severity: severityFilter,
      centreId: centreFilter,
      dateFrom,
      dateTo,
      page: page - 1,
      size: pageSize,
    })
      .then((res) => {
        if (!cancelled) {
          setLogsState({
            requestKey: logsRequestKey,
            logs: res.content,
            total: res.totalElements,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          message.error(extractBackendError(err).message || 'Failed to load audit logs.');
          setLogsState((prev) => ({ ...prev, requestKey: logsRequestKey }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    logsRequestKey,
    searchTerm,
    roleFilter,
    moduleFilter,
    actionFilter,
    statusFilter,
    severityFilter,
    centreFilter,
    dateFrom,
    dateTo,
    page,
    pageSize,
  ]);

  const summary = summaryState.data;
  const summaryLoading = summaryState.requestKey !== summaryRequestKey;
  const logs = logsState.logs;
  const total = logsState.total;
  const loading = logsState.requestKey !== logsRequestKey;

  const moduleOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_MODULES);
    summary?.byModule?.forEach((m) => set.add(m.module));
    return Array.from(set).sort();
  }, [summary]);

  const actionOptions = useMemo(() => {
    const list = summary?.availableActions ?? [];
    const filtered = moduleFilter ? list.filter((a) => a.module === moduleFilter) : list;
    return filtered.map((a) => a.action);
  }, [summary, moduleFilter]);

  const handleRefresh = () => {
    setRefreshTick((prev) => prev + 1);
  };

  const handleSearch = () => {
    setPage(1);
    setSearchTerm(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setRoleFilter(undefined);
    setModuleFilter(undefined);
    setActionFilter(undefined);
    setStatusFilter(undefined);
    setSeverityFilter(undefined);
    setCentreFilter(undefined);
    setDateRange(null);
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportAuditLogsCsv({
        search: searchTerm,
        role: roleFilter,
        module: moduleFilter,
        action: actionFilter,
        status: statusFilter,
        severity: severityFilter,
        centreId: centreFilter,
        dateFrom,
        dateTo,
      });
      message.success('Audit logs CSV exported.');
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to export audit logs.');
    } finally {
      setExporting(false);
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setPage(pagination.current || 1);
    setPageSize(pagination.pageSize || 25);
  };

  const columns: ColumnsType<AuditLogDto> = [
    {
      title: 'Timestamp',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 175,
      render: (val: string) => (
        <Space direction="vertical" size={0}>
          <Text strong style={{ fontSize: 13 }}>
            {dayjs(val).format('DD MMM YYYY')}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {dayjs(val).format('HH:mm:ss')}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Actor & Role',
      key: 'actor',
      width: 195,
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>{record.actorUsername || 'Anonymous'}</Text>
          <Space size={4} wrap>
            <Tag color={ROLE_COLORS[record.actorRole] || 'default'} style={{ marginInlineEnd: 0, fontWeight: 600 }}>
              {record.actorRole}
            </Tag>
            {record.ipAddress && (
              <Tooltip title={`IP Address: ${record.ipAddress}`}>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {record.ipAddress}
                </Text>
              </Tooltip>
            )}
          </Space>
        </Space>
      ),
    },
    {
      title: 'Module & Action',
      key: 'action',
      width: 240,
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <Tag color="geekblue" style={{ width: 'fit-content', fontWeight: 600 }}>
            {formatEnumLabel(record.module)}
          </Tag>
          <Text strong style={{ fontSize: 13 }}>
            {formatEnumLabel(record.action)}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Event Summary & Target',
      key: 'summary',
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <Text>{record.summary}</Text>
          <Space size={6} wrap>
            {record.targetType && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {record.targetType}
                {record.targetLabel ? `: ${record.targetLabel}` : record.targetId ? ` #${record.targetId}` : ''}
              </Text>
            )}
            {record.centreId && centreNameMap.get(record.centreId) && (
              <Tag style={{ fontSize: 11 }}>{centreNameMap.get(record.centreId)}</Tag>
            )}
          </Space>
        </Space>
      ),
    },
    {
      title: 'Outcome',
      key: 'status',
      width: 150,
      render: (_, record) => (
        <Space direction="vertical" size={4}>
          <Tag
            icon={record.status === 'SUCCESS' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
            color={record.status === 'SUCCESS' ? 'success' : 'error'}
            style={{ marginInlineEnd: 0 }}
          >
            {record.status}
          </Tag>
          <Tag color={SEVERITY_COLORS[record.severity] || 'default'} style={{ marginInlineEnd: 0 }}>
            {record.severity}
          </Tag>
        </Space>
      ),
    },
    {
      title: 'Inspect',
      key: 'inspect',
      width: 90,
      align: 'center',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedLog(record)}
        >
          Details
        </Button>
      ),
    },
  ];

  const hasActiveFilters = Boolean(
    searchTerm ||
      roleFilter ||
      moduleFilter ||
      actionFilter ||
      statusFilter ||
      severityFilter ||
      centreFilter !== undefined ||
      dateFrom ||
      dateTo
  );

  return (
    <div className="audit-logs-page">
      <div className="al-header">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            <AuditOutlined style={{ marginRight: 10, color: '#0a2240' }} />
            Audit Logs
          </Title>
          <Text type="secondary">
            Security and activity trail capturing key events across Admin, Director, Coach, Parent, and Player roles.
          </Text>
        </div>
        <Space wrap>
          <Segmented
            value={summaryDays}
            onChange={(val) => setSummaryDays(Number(val))}
            options={[
              { label: '7 Days', value: 7 },
              { label: '30 Days', value: 30 },
              { label: '90 Days', value: 90 },
            ]}
          />
          <Button icon={<DownloadOutlined />} onClick={handleExport} loading={exporting}>
            Export CSV
          </Button>
          <Button type="primary" icon={<ReloadOutlined />} onClick={handleRefresh} loading={loading || summaryLoading}>
            Refresh
          </Button>
        </Space>
      </div>

      {/* KPI Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={12} lg={6}>
          <Card className="al-kpi-card" loading={summaryLoading && !summary}>
            <Statistic
              title={`Total Events (${summaryDays}d)`}
              value={summary?.totals.totalEvents ?? 0}
              prefix={<AuditOutlined style={{ color: '#0a2240' }} />}
            />
            <Text type="secondary" className="al-kpi-sub">
              {summary?.totals.successCount ?? 0} succeeded
            </Text>
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card className="al-kpi-card al-kpi-danger" loading={summaryLoading && !summary}>
            <Statistic
              title={`Failures & Denials (${summaryDays}d)`}
              value={summary?.totals.failureCount ?? 0}
              prefix={<CloseCircleOutlined style={{ color: '#dc2626' }} />}
            />
            <Text type="secondary" className="al-kpi-sub">
              Failed logins &amp; blocked actions
            </Text>
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card className="al-kpi-card al-kpi-warning" loading={summaryLoading && !summary}>
            <Statistic
              title={`Warnings & Critical (${summaryDays}d)`}
              value={summary?.totals.alertCount ?? 0}
              prefix={<WarningOutlined style={{ color: '#d97706' }} />}
            />
            <Text type="secondary" className="al-kpi-sub">
              Sensitive changes &amp; alerts
            </Text>
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card className="al-kpi-card al-kpi-success" loading={summaryLoading && !summary}>
            <Statistic
              title={`Active Users (${summaryDays}d)`}
              value={summary?.totals.uniqueActors ?? 0}
              prefix={<TeamOutlined style={{ color: '#16a34a' }} />}
            />
            <Text type="secondary" className="al-kpi-sub">
              Distinct authenticated actors
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Quick Role Breakdown Strip */}
      {summary && summary.byRole.length > 0 && (
        <Card className="al-card" size="small" style={{ marginBottom: 16 }}>
          <div className="al-role-strip">
            <Text type="secondary" strong style={{ marginRight: 8 }}>
              Events by Role ({summaryDays}d):
            </Text>
            <Space wrap size={8}>
              {summary.byRole.map((item) => {
                const active = roleFilter === item.role;
                return (
                  <Tag
                    key={item.role}
                    color={active ? '#0a2240' : ROLE_COLORS[item.role] || 'default'}
                    className="al-role-pill"
                    onClick={() => {
                      setPage(1);
                      setRoleFilter((prev) => (prev === item.role ? undefined : item.role));
                    }}
                  >
                    {item.role}: <strong>{item.count}</strong>
                  </Tag>
                );
              })}
            </Space>
          </div>
        </Card>
      )}

      {/* Multi-Parameter Filter Bar */}
      <Card
        className="al-card"
        style={{ marginBottom: 16 }}
        title={
          <Space size={6}>
            <FilterOutlined />
            <span>Filter Audit Trail</span>
          </Space>
        }
        extra={
          hasActiveFilters ? (
            <Button size="small" onClick={handleResetFilters}>
              Clear All Filters
            </Button>
          ) : null
        }
      >
        <Row gutter={[12, 12]}>
          <Col xs={24} md={10} lg={8}>
            <Input
              allowClear
              placeholder="Search username, summary, action, target, IP, or path..."
              prefix={<SearchOutlined />}
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value) {
                  setPage(1);
                  setSearchTerm('');
                }
              }}
              onPressEnter={handleSearch}
            />
          </Col>
          <Col xs={12} md={7} lg={4}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="User Role"
              value={roleFilter}
              onChange={(val) => {
                setPage(1);
                setRoleFilter(val);
              }}
              options={ROLE_OPTIONS.map((r) => ({ label: r, value: r }))}
            />
          </Col>
          <Col xs={12} md={7} lg={4}>
            <Select
              allowClear
              showSearch
              style={{ width: '100%' }}
              placeholder="Module"
              value={moduleFilter}
              onChange={(val) => {
                setPage(1);
                setModuleFilter(val);
                setActionFilter(undefined);
              }}
              options={moduleOptions.map((m) => ({ label: formatEnumLabel(m), value: m }))}
            />
          </Col>
          <Col xs={12} md={8} lg={4}>
            <Select
              allowClear
              showSearch
              style={{ width: '100%' }}
              placeholder="Action"
              value={actionFilter}
              onChange={(val) => {
                setPage(1);
                setActionFilter(val);
              }}
              options={actionOptions.map((a) => ({ label: formatEnumLabel(a), value: a }))}
            />
          </Col>
          <Col xs={12} md={8} lg={4}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Status"
              value={statusFilter}
              onChange={(val) => {
                setPage(1);
                setStatusFilter(val);
              }}
              options={[
                { label: 'Success', value: 'SUCCESS' },
                { label: 'Failure', value: 'FAILURE' },
              ]}
            />
          </Col>
          <Col xs={12} md={8} lg={4}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Severity"
              value={severityFilter}
              onChange={(val) => {
                setPage(1);
                setSeverityFilter(val);
              }}
              options={[
                { label: 'Info', value: 'INFO' },
                { label: 'Warning', value: 'WARNING' },
                { label: 'Critical', value: 'CRITICAL' },
              ]}
            />
          </Col>
          <Col xs={12} md={8} lg={5}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Training Centre"
              value={centreFilter}
              onChange={(val) => {
                setPage(1);
                setCentreFilter(val);
              }}
              options={centres.map((c) => ({ label: c.name, value: Number(c.id) }))}
            />
          </Col>
          <Col xs={24} md={10} lg={7}>
            <RangePicker
              style={{ width: '100%' }}
              value={dateRange}
              onChange={(vals) => {
                setPage(1);
                setDateRange(vals as [Dayjs | null, Dayjs | null] | null);
              }}
            />
          </Col>
          <Col xs={24} md={6} lg={4}>
            <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch} block>
              Search
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Audit Logs Table */}
      <Card className="al-card">
        <Table<AuditLogDto>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={logs}
          scroll={{ x: 980 }}
          locale={{
            emptyText: (
              <Empty description="No audit log entries match the current filters." />
            ),
          }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '25', '50', '100'],
            showTotal: (t, range) => `${range[0]}-${range[1]} of ${t} events`,
          }}
          onChange={handleTableChange}
        />
      </Card>

      {/* Detail Inspection Drawer */}
      <Drawer
        title={
          selectedLog ? (
            <Space>
              <AuditOutlined />
              <span>Audit Event #{selectedLog.id}</span>
            </Space>
          ) : (
            'Audit Event Details'
          )
        }
        placement="right"
        width={560}
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="Timestamp">
                {dayjs(selectedLog.createdAt).format('DD MMM YYYY, HH:mm:ss')} (UTC:{' '}
                {selectedLog.createdAt})
              </Descriptions.Item>
              <Descriptions.Item label="Actor">
                <Space wrap>
                  <Text strong>{selectedLog.actorUsername || 'Anonymous'}</Text>
                  {selectedLog.actorUserId && (
                    <Text type="secondary">(User ID: {selectedLog.actorUserId})</Text>
                  )}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Roles">
                <Space wrap>
                  {(selectedLog.actorRoles.length > 0
                    ? selectedLog.actorRoles
                    : [selectedLog.actorRole]
                  ).map((role) => (
                    <Tag key={role} color={ROLE_COLORS[role] || 'default'}>
                      {role}
                    </Tag>
                  ))}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Module">
                <Tag color="geekblue">{selectedLog.module}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Action">
                <Text code>{selectedLog.action}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Status / Severity">
                <Space>
                  <Tag color={selectedLog.status === 'SUCCESS' ? 'success' : 'error'}>
                    {selectedLog.status}
                  </Tag>
                  <Tag color={SEVERITY_COLORS[selectedLog.severity] || 'default'}>
                    {selectedLog.severity}
                  </Tag>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Summary">{selectedLog.summary}</Descriptions.Item>
              {(selectedLog.targetType || selectedLog.targetId || selectedLog.targetLabel) && (
                <Descriptions.Item label="Target">
                  {[
                    selectedLog.targetType,
                    selectedLog.targetLabel,
                    selectedLog.targetId ? `(ID: ${selectedLog.targetId})` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Descriptions.Item>
              )}
              {selectedLog.centreId && (
                <Descriptions.Item label="Centre">
                  {centreNameMap.get(selectedLog.centreId) || `Centre #${selectedLog.centreId}`}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="HTTP Request">
                {selectedLog.httpMethod || selectedLog.requestPath ? (
                  <Text code>
                    {selectedLog.httpMethod || ''} {selectedLog.requestPath || ''}
                  </Text>
                ) : (
                  '—'
                )}
              </Descriptions.Item>
              <Descriptions.Item label="IP Address">
                {selectedLog.ipAddress || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="User Agent">
                <Text style={{ fontSize: 12, wordBreak: 'break-word' }}>
                  {selectedLog.userAgent || '—'}
                </Text>
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Title level={5} style={{ marginBottom: 8 }}>
                Event Metadata
              </Title>
              {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 ? (
                <pre className="al-metadata-json">
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              ) : (
                <Text type="secondary">No additional metadata recorded for this event.</Text>
              )}
            </div>
          </Space>
        )}
      </Drawer>
    </div>
  );
};
