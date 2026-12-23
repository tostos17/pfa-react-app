import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Table,
  Input,
  Avatar,
  Tag,
  Card,
  Row,
  Col,
  Space,
  Typography,
  Button,
  message,
  Tooltip,
  Modal,
  Radio,
  Select,
  InputNumber,
  Checkbox,
  Alert,
  Segmented,
  Pagination,
  Empty,
  Spin,
  Badge,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  UserOutlined,
  EyeOutlined,
  PlusOutlined,
  EditOutlined,
  SolutionOutlined,
  SwapOutlined,
  PercentageOutlined,
  BankOutlined,
  PhoneOutlined,
  TeamOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  CheckCircleOutlined,
  FileProtectOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { apiClient } from '../../config/axios';
import { PlayerFormDrawer } from './PlayerFormDrawer';
import { ConsentFormModal } from '../onboarding/ConsentFormModal';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import './PlayerRoster.scss';

const { Text, Title } = Typography;

// Matches backend PlayerProfileResponse payload structure
interface PlayerProfileResponse {
  id: number;
  playerId: string;
  playerName: string;
  category: string | null;
  parentPhone: string;
  age: string;
  heightCm: number;
  weightKg: number;
  dominantFoot: string;
  position: string;
  preferredJerseyNumber: number | null;
  biography: string | null;
  photo: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  centreId?: number | null;
  centreCode?: string | null;
  centreName?: string | null;
  discounted?: boolean;
  percentDiscount?: number;
}

const getPositionColor = (pos?: string): string => {
  const norm = (pos || '').toUpperCase();
  if (norm.includes('GOAL') || norm === 'GK') return 'gold';
  if (norm.includes('DEF') || norm.includes('BACK')) return 'cyan';
  if (norm.includes('MID')) return 'geekblue';
  if (norm.includes('FORW') || norm.includes('STRIK') || norm.includes('WING')) return 'volcano';
  return 'blue';
};

const getStatusMeta = (status?: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED') => {
  if (status === 'SUSPENDED') {
    return { label: 'Suspended', color: 'orange', badge: 'warning' as const, dot: '#fa8c16' };
  }
  if (status === 'DEACTIVATED') {
    return { label: 'Deactivated', color: 'volcano', badge: 'error' as const, dot: '#ff4d4f' };
  }
  return { label: 'Active', color: 'green', badge: 'success' as const, dot: '#52c41a' };
};

const formatDisplayName = (name?: string) => {
  if (!name) return 'Unnamed Athlete';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

interface PlayerRosterProps {
  openCreateOnLoad?: boolean;
}

export const PlayerRoster: React.FC<PlayerRosterProps> = ({ openCreateOnLoad = false }) => {
  const { centres, selectedCentreId, setSelectedCentreId, isCrossCentre } = useCentre();
  const [profiles, setProfiles] = useState<PlayerProfileResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Drawer states for management
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfileResponse | null>(null);

  // Status modal states
  const [isStatusModalOpen, setIsStatusModalOpen] = useState<boolean>(false);
  const [statusRecord, setStatusRecord] = useState<PlayerProfileResponse | null>(null);
  const [newStatus, setNewStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'>('ACTIVE');
  const [submittingStatus, setSubmittingStatus] = useState<boolean>(false);

  // Transfer centre modal states
  const [isTransferModalOpen, setIsTransferModalOpen] = useState<boolean>(false);
  const [transferRecord, setTransferRecord] = useState<PlayerProfileResponse | null>(null);
  const [targetCentreId, setTargetCentreId] = useState<number | null>(null);
  const [submittingTransfer, setSubmittingTransfer] = useState<boolean>(false);

  // Tuition discount modal states
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState<boolean>(false);
  const [discountRecord, setDiscountRecord] = useState<PlayerProfileResponse | null>(null);
  const [discountEnabled, setDiscountEnabled] = useState<boolean>(false);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [applyDiscountToActiveInvoice, setApplyDiscountToActiveInvoice] = useState<boolean>(true);
  const [submittingDiscount, setSubmittingDiscount] = useState<boolean>(false);

  // Consent form modal states
  const [consentModalOpen, setConsentModalOpen] = useState<boolean>(false);
  const [consentPlayerId, setConsentPlayerId] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  const [pagination, setPagination] = useState<TablePaginationConfig>({
    current: 1,
    pageSize: 10,
    total: 0,
    showSizeChanger: true,
    pageSizeOptions: ['10', '20', '50'],
  });

  const fetchProfiles = useCallback(
    async (page = 1, size = pagination.pageSize || 10, search = searchQuery, centreOverride?: number | null) => {
      setLoading(true);
      try {
        const effectiveCentreId = centreOverride !== undefined ? centreOverride : selectedCentreId;
        const response = await apiClient.get('/players/profile/all', {
          params: {
            search: search || undefined,
            centreId: effectiveCentreId || undefined,
            pageNumber: page - 1,
            pageSize: size,
          },
        });

        const apiResponse = response.data;
        if (apiResponse.success && apiResponse.body) {
          setProfiles(apiResponse.body.content || []);
          setPagination((prev) => ({
            ...prev,
            current: page,
            pageSize: size,
            total: apiResponse.body.totalElements || 0,
          }));
        } else {
          message.error(apiResponse.message || 'Failed to fetch roster details.');
        }
      } catch {
        message.error('Connection failed while retrieving player profile matrices.');
      } finally {
        setLoading(false);
      }
    },
    [pagination.pageSize, searchQuery, selectedCentreId]
  );

  useEffect(() => {
    fetchProfiles(1, pagination.pageSize || 10, searchQuery, selectedCentreId);
  }, [selectedCentreId]);

  useEffect(() => {
    if (openCreateOnLoad) {
      setSelectedPlayer(null);
      setDrawerOpen(true);
    }
  }, [openCreateOnLoad, location.key]);

  const displayedProfiles = useMemo(() => {
    if (statusFilter === 'ALL') return profiles;
    return profiles.filter((p) => (p.status || 'ACTIVE') === statusFilter);
  }, [profiles, statusFilter]);

  const activeCount = useMemo(
    () => profiles.filter((p) => (p.status || 'ACTIVE') === 'ACTIVE').length,
    [profiles]
  );

  const activeCentreLabel = useMemo(() => {
    if (selectedCentreId === null) return 'All Centres';
    return centres.find((c) => c.id === selectedCentreId)?.name || 'Selected Centre';
  }, [centres, selectedCentreId]);

  const openDiscountModal = (record: PlayerProfileResponse) => {
    const hasDiscount = Boolean(record.discounted) && Number(record.percentDiscount || 0) > 0;
    setDiscountRecord(record);
    setDiscountEnabled(hasDiscount);
    setDiscountPercent(hasDiscount ? Number(record.percentDiscount) : 10);
    setApplyDiscountToActiveInvoice(true);
    setIsDiscountModalOpen(true);
  };

  const handleUpdateDiscount = async () => {
    if (!discountRecord) return;
    if (discountEnabled && (discountPercent < 0 || discountPercent > 100 || Number.isNaN(discountPercent))) {
      message.error('Please enter a valid discount percentage between 0 and 100.');
      return;
    }
    setSubmittingDiscount(true);
    try {
      const effectiveEnabled = discountEnabled && discountPercent > 0;
      const res = await apiClient.put(`/players/${discountRecord.id}/discount`, {
        discounted: effectiveEnabled,
        percentDiscount: effectiveEnabled ? discountPercent : 0,
        applyToActiveTermInvoice: applyDiscountToActiveInvoice,
      });
      const updatedInvoices = res.data?.body?.updatedActiveInvoices || 0;
      const summary = effectiveEnabled ? `${discountPercent}% tuition discount` : 'standard full tuition (0% discount)';
      message.success(
        `Updated ${formatDisplayName(discountRecord.playerName)} to ${summary}${
          updatedInvoices > 0 ? ` and recalculated ${updatedInvoices} active tuition invoice(s).` : '.'
        }`
      );
      setIsDiscountModalOpen(false);
      fetchProfiles(pagination.current || 1);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update player discount.');
    } finally {
      setSubmittingDiscount(false);
    }
  };

  const discountPreviewFee = useMemo(() => {
    if (!discountRecord) return null;
    const centre = centres.find((c) => Number(c.id) === Number(discountRecord.centreId));
    const baseFee = centre ? Number(centre.defaultTuitionFee) : 0;
    if (!baseFee) return null;
    const pct = discountEnabled ? Math.min(100, Math.max(0, Number(discountPercent) || 0)) : 0;
    const savings = Math.round(((baseFee * pct) / 100) * 100) / 100;
    const net = Math.max(0, Math.round((baseFee - savings) * 100) / 100);
    return { centreName: centre?.name || '', baseFee, pct, savings, net };
  }, [discountRecord, centres, discountEnabled, discountPercent]);

  const openTransferModal = (record: PlayerProfileResponse) => {
    setTransferRecord(record);
    setTargetCentreId(record.centreId || null);
    setIsTransferModalOpen(true);
  };

  const handleTransferCentre = async () => {
    if (!transferRecord || !targetCentreId) return;
    setSubmittingTransfer(true);
    try {
      await apiClient.put(`/players/${transferRecord.id}/centre`, { centreId: targetCentreId });
      message.success(`Transferred ${formatDisplayName(transferRecord.playerName)} to new centre successfully.`);
      setIsTransferModalOpen(false);
      fetchProfiles(pagination.current || 1);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update player centre.');
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const openStatusModal = (record: PlayerProfileResponse) => {
    setStatusRecord(record);
    setNewStatus(record.status || 'ACTIVE');
    setIsStatusModalOpen(true);
  };

  const handleUpdateStatus = async () => {
    if (!statusRecord) return;
    setSubmittingStatus(true);
    try {
      const playerDbId = statusRecord.id;
      if (!playerDbId) {
        throw new Error('Missing player database ID.');
      }

      await apiClient.put(`/players/${playerDbId}/status`, { status: newStatus });
      message.success(`Status for ${formatDisplayName(statusRecord.playerName)} updated to ${newStatus}.`);
      setIsStatusModalOpen(false);
      fetchProfiles(pagination.current || 1);
    } catch (err: any) {
      console.error(err);
      message.error(err.response?.data?.message || 'Failed to update player status.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleTableChange = (newPagination: TablePaginationConfig) => {
    fetchProfiles(newPagination.current || 1, newPagination.pageSize || 10, searchQuery);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    fetchProfiles(1, pagination.pageSize || 10, '');
  };

  const openEditDrawer = (record: PlayerProfileResponse) => {
    setSelectedPlayer(record);
    setDrawerOpen(true);
  };

  const openCreateDrawer = () => {
    setSelectedPlayer(null);
    setDrawerOpen(true);
  };

  const renderFootPill = (foot?: string) => {
    const normalize = foot?.toUpperCase();
    if (normalize === 'RIGHT') return <Tag color="blue" className="compact-pill">Right</Tag>;
    if (normalize === 'LEFT') return <Tag color="orange" className="compact-pill">Left</Tag>;
    if (normalize === 'BOTH') return <Tag color="purple" className="compact-pill">Both</Tag>;
    return <Tag className="compact-pill">{foot || '—'}</Tag>;
  };

  const columns: ColumnsType<PlayerProfileResponse> = [
    {
      title: 'Athlete',
      dataIndex: 'playerName',
      key: 'athlete',
      width: 270,
      sorter: (a, b) => a.playerName.localeCompare(b.playerName),
      render: (_: string, record) => {
        const displayName = formatDisplayName(record.playerName);
        const statusMeta = getStatusMeta(record.status);
        return (
          <div className="athlete-identity-cell">
            <Badge dot color={statusMeta.dot} offset={[-4, 38]}>
              <Avatar
                src={record.photo}
                icon={<UserOutlined />}
                size={44}
                className="roster-avatar-frame"
                onClick={() => navigate(`/players/profile/${record.playerId}`)}
              />
            </Badge>
            <div className="athlete-identity-meta">
              <div className="athlete-name-row">
                <a
                  className="athlete-name-link"
                  onClick={() => navigate(`/players/profile/${record.playerId}`)}
                >
                  {displayName}
                </a>
                {record.preferredJerseyNumber ? (
                  <span className="jersey-chip">#{record.preferredJerseyNumber}</span>
                ) : null}
              </div>
              <div className="athlete-submeta">
                <span>{record.age || 'Age N/A'}</span>
                {record.parentPhone && (
                  <>
                    <span className="meta-dot">•</span>
                    <span>
                      <PhoneOutlined style={{ marginRight: 4, fontSize: 11 }} />
                      {record.parentPhone}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Position & Category',
      key: 'role',
      width: 185,
      render: (_, record) => (
        <div className="role-stack-cell">
          <Tag color={getPositionColor(record.position)} className="position-pill">
            {record.position || 'UNASSIGNED'}
          </Tag>
          {record.category ? (
            <Tag color="purple" className="compact-pill">
              {record.category}
            </Tag>
          ) : (
            <Text type="secondary" style={{ fontSize: 12 }}>No category</Text>
          )}
        </div>
      ),
    },
    {
      title: 'Training Centre',
      dataIndex: 'centreName',
      key: 'centreName',
      width: 185,
      render: (name: string | null, record) => (
        <Space direction="vertical" size={4}>
          {name ? (
            <Tag color={getCentreTagColor(record.centreCode || name)} icon={<BankOutlined />} className="centre-pill">
              {name}
            </Tag>
          ) : (
            <Text type="secondary">Unassigned</Text>
          )}
          {isCrossCentre && record.discounted && Number(record.percentDiscount) > 0 && (
            <Tag color="green" icon={<PercentageOutlined />} className="compact-pill">
              {record.percentDiscount}% Off
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Physical Profile',
      key: 'biometrics',
      width: 185,
      render: (_, record) => (
        <div className="physical-profile-cell">
          <div className="biometric-line">
            <span className="bio-metric">
              <Text type="secondary">H</Text> {record.heightCm ? `${record.heightCm} cm` : '—'}
            </span>
            <span className="meta-dot">•</span>
            <span className="bio-metric">
              <Text type="secondary">W</Text> {record.weightKg ? `${record.weightKg} kg` : '—'}
            </span>
          </div>
          <div className="foot-line">
            <Text type="secondary" style={{ fontSize: 11, marginRight: 6 }}>Foot:</Text>
            {renderFootPill(record.dominantFoot)}
          </div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 125,
      render: (status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED') => {
        const meta = getStatusMeta(status);
        return (
          <Tag color={meta.color} className="status-pill">
            <span className="status-dot" style={{ backgroundColor: meta.dot }} />
            {meta.label}
          </Tag>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 168,
      align: 'right',
      render: (_, record) => (
        <Space size={4} className="roster-action-cluster">
          <Tooltip title="View Profile Analytics">
            <Button
              type="text"
              size="small"
              className="roster-action-btn view-btn"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/players/profile/${record.playerId}`)}
            />
          </Tooltip>
          <Tooltip title="Edit Profile">
            <Button
              type="text"
              size="small"
              className="roster-action-btn edit-btn"
              icon={<EditOutlined />}
              onClick={() => openEditDrawer(record)}
            />
          </Tooltip>
          <Tooltip title="Manage Status">
            <Button
              type="text"
              size="small"
              className="roster-action-btn status-btn"
              icon={<SolutionOutlined />}
              onClick={() => openStatusModal(record)}
            />
          </Tooltip>
          {isCrossCentre && (
            <Tooltip title="View Consent Form">
              <Button
                type="text"
                size="small"
                className="roster-action-btn"
                icon={<FileProtectOutlined />}
                onClick={() => {
                  setConsentPlayerId(record.playerId);
                  setConsentModalOpen(true);
                }}
              />
            </Tooltip>
          )}
          {isCrossCentre && (
            <Tooltip title="Manage Tuition Discount">
              <Button
                type="text"
                size="small"
                className="roster-action-btn"
                icon={<PercentageOutlined />}
                onClick={() => openDiscountModal(record)}
              />
            </Tooltip>
          )}
          {isCrossCentre && (
            <Tooltip title="Transfer Centre">
              <Button
                type="text"
                size="small"
                className="roster-action-btn transfer-btn"
                icon={<SwapOutlined />}
                onClick={() => openTransferModal(record)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="player-roster-view-wrapper">
      {/* Executive Hero Banner */}
      <div className="roster-hero-banner">
        <div className="roster-hero-copy">
          <div className="roster-hero-eyebrow">
            <TeamOutlined /> PIONEERS FOOTBALL ACADEMY
          </div>
          <Title level={2} className="roster-hero-title">
            Academy Roster Management
          </Title>
          <Text className="roster-hero-subtitle">
            Monitor squad profiles, training centre placements, biometrics, and athlete status across the academy.
          </Text>
        </div>

        <div className="roster-hero-right">
          <div className="roster-kpi-strip">
            <div className="kpi-chip">
              <span className="kpi-label">Total Athletes</span>
              <span className="kpi-value">{pagination.total || 0}</span>
            </div>
            <div className="kpi-chip">
              <span className="kpi-label">Active (Page)</span>
              <span className="kpi-value kpi-active">
                <CheckCircleOutlined style={{ fontSize: 14, marginRight: 5 }} />
                {activeCount}
              </span>
            </div>
            <div className="kpi-chip">
              <span className="kpi-label">Scope</span>
              <span className="kpi-value kpi-scope">{activeCentreLabel}</span>
            </div>
          </div>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="large"
            className="add-athlete-cta"
            onClick={openCreateDrawer}
          >
            Add Athlete Profile
          </Button>
        </div>
      </div>

      {/* Filter & View Switcher Toolbar */}
      <Card className="roster-filter-card" bordered={false}>
        <div className="roster-toolbar">
          <div className="toolbar-search">
            <Input
              placeholder="Search by athlete name, category, centre, or parent phone..."
              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onPressEnter={() => fetchProfiles(1)}
              size="large"
              allowClear
            />
          </div>

          <div className="toolbar-controls">
            {isCrossCentre && (
              <Select
                size="large"
                className="toolbar-select"
                value={selectedCentreId === null ? 'ALL' : selectedCentreId}
                onChange={(val) => setSelectedCentreId(val === 'ALL' ? null : Number(val))}
                placeholder="Training Centre"
              >
                <Select.Option value="ALL">All Centres</Select.Option>
                {centres.map((c) => (
                  <Select.Option key={c.id} value={c.id}>
                    {c.name}
                  </Select.Option>
                ))}
              </Select>
            )}

            <Select
              size="large"
              className="toolbar-status-select"
              value={statusFilter}
              onChange={setStatusFilter}
            >
              <Select.Option value="ALL">All Statuses</Select.Option>
              <Select.Option value="ACTIVE">Active</Select.Option>
              <Select.Option value="SUSPENDED">Suspended</Select.Option>
              <Select.Option value="DEACTIVATED">Deactivated</Select.Option>
            </Select>

            <Button type="primary" size="large" icon={<SearchOutlined />} onClick={() => fetchProfiles(1)}>
              Search
            </Button>

            <Tooltip title="Reset filters">
              <Button size="large" icon={<ReloadOutlined />} onClick={handleClearFilters} />
            </Tooltip>

            <Segmented
              size="large"
              value={viewMode}
              onChange={(val) => setViewMode(val as 'table' | 'cards')}
              options={[
                { value: 'table', icon: <UnorderedListOutlined />, label: 'Table' },
                { value: 'cards', icon: <AppstoreOutlined />, label: 'Cards' },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Main Content Area: Table or Card Grid */}
      {viewMode === 'table' ? (
        <div className="roster-table-surface">
          <Table
            columns={columns}
            dataSource={displayedProfiles}
            rowKey="playerId"
            pagination={{
              ...pagination,
              showTotal: (total, range) => `${range[0]}–${range[1]} of ${total} athletes`,
            }}
            loading={loading}
            onChange={handleTableChange}
            bordered={false}
            scroll={{ x: 'max-content' }}
            className="premium-roster-table"
            locale={{
              emptyText: (
                <Empty
                  description="No athletes match your current search or filter criteria."
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                />
              ),
            }}
          />
        </div>
      ) : (
        <div className="roster-cards-surface">
          {loading ? (
            <div className="roster-cards-loading">
              <Spin size="large" tip="Loading academy roster..." />
            </div>
          ) : displayedProfiles.length === 0 ? (
            <Card bordered={false} className="roster-empty-card">
              <Empty description="No athletes match your current search or filter criteria." />
            </Card>
          ) : (
            <>
              <Row gutter={[18, 18]}>
                {displayedProfiles.map((record) => {
                  const displayName = formatDisplayName(record.playerName);
                  const statusMeta = getStatusMeta(record.status);
                  return (
                    <Col xs={24} sm={12} xl={8} key={record.playerId}>
                      <Card bordered={false} className="athlete-profile-card">
                        <div className="athlete-card-top">
                          <div className="athlete-card-identity">
                            <Badge dot color={statusMeta.dot} offset={[-5, 46]}>
                              <Avatar
                                src={record.photo}
                                icon={<UserOutlined />}
                                size={54}
                                className="roster-avatar-frame"
                                onClick={() => navigate(`/players/profile/${record.playerId}`)}
                              />
                            </Badge>
                            <div className="athlete-card-heading">
                              <a
                                className="athlete-card-name"
                                onClick={() => navigate(`/players/profile/${record.playerId}`)}
                              >
                                {displayName}
                              </a>
                              <div className="athlete-card-tags">
                                {record.preferredJerseyNumber ? (
                                  <span className="jersey-chip">#{record.preferredJerseyNumber}</span>
                                ) : null}
                                <Tag color={getPositionColor(record.position)} className="compact-pill">
                                  {record.position || 'UNASSIGNED'}
                                </Tag>
                                {record.category && (
                                  <Tag color="purple" className="compact-pill">
                                    {record.category}
                                  </Tag>
                                )}
                              </div>
                            </div>
                          </div>
                          <Tag color={statusMeta.color} className="status-pill">
                            <span className="status-dot" style={{ backgroundColor: statusMeta.dot }} />
                            {statusMeta.label}
                          </Tag>
                        </div>

                        <div className="athlete-card-centre-row">
                          <Space size={4} wrap>
                            {record.centreName ? (
                              <Tag
                                color={getCentreTagColor(record.centreCode || record.centreName)}
                                icon={<BankOutlined />}
                                className="centre-pill"
                              >
                                {record.centreName}
                              </Tag>
                            ) : (
                              <Tag className="centre-pill">Unassigned Centre</Tag>
                            )}
                            {isCrossCentre && record.discounted && Number(record.percentDiscount) > 0 && (
                              <Tag color="green" icon={<PercentageOutlined />} className="compact-pill">
                                {record.percentDiscount}% Off
                              </Tag>
                            )}
                          </Space>
                          {record.parentPhone && (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              <PhoneOutlined style={{ marginRight: 4 }} />
                              {record.parentPhone}
                            </Text>
                          )}
                        </div>

                        <div className="athlete-card-metrics">
                          <div className="metric-box">
                            <span className="metric-label">Age</span>
                            <span className="metric-val">{record.age || '—'}</span>
                          </div>
                          <div className="metric-box">
                            <span className="metric-label">Height</span>
                            <span className="metric-val">{record.heightCm ? `${record.heightCm} cm` : '—'}</span>
                          </div>
                          <div className="metric-box">
                            <span className="metric-label">Weight</span>
                            <span className="metric-val">{record.weightKg ? `${record.weightKg} kg` : '—'}</span>
                          </div>
                          <div className="metric-box">
                            <span className="metric-label">Foot</span>
                            <span className="metric-val">{record.dominantFoot || '—'}</span>
                          </div>
                        </div>

                        <div className="athlete-card-footer">
                          <Button
                            type="primary"
                            ghost
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/players/profile/${record.playerId}`)}
                          >
                            View Profile
                          </Button>
                          <Space size={4}>
                            <Tooltip title="Edit Profile">
                              <Button
                                type="text"
                                size="small"
                                className="roster-action-btn edit-btn"
                                icon={<EditOutlined />}
                                onClick={() => openEditDrawer(record)}
                              />
                            </Tooltip>
                            <Tooltip title="Manage Status">
                              <Button
                                type="text"
                                size="small"
                                className="roster-action-btn status-btn"
                                icon={<SolutionOutlined />}
                                onClick={() => openStatusModal(record)}
                              />
                            </Tooltip>
                            {isCrossCentre && (
                              <Tooltip title="View Consent Form">
                                <Button
                                  type="text"
                                  size="small"
                                  className="roster-action-btn"
                                  icon={<FileProtectOutlined />}
                                  onClick={() => {
                                    setConsentPlayerId(record.playerId);
                                    setConsentModalOpen(true);
                                  }}
                                />
                              </Tooltip>
                            )}
                            {isCrossCentre && (
                              <Tooltip title="Manage Tuition Discount">
                                <Button
                                  type="text"
                                  size="small"
                                  className="roster-action-btn"
                                  icon={<PercentageOutlined />}
                                  onClick={() => openDiscountModal(record)}
                                />
                              </Tooltip>
                            )}
                            {isCrossCentre && (
                              <Tooltip title="Transfer Centre">
                                <Button
                                  type="text"
                                  size="small"
                                  className="roster-action-btn transfer-btn"
                                  icon={<SwapOutlined />}
                                  onClick={() => openTransferModal(record)}
                                />
                              </Tooltip>
                            )}
                          </Space>
                        </div>
                      </Card>
                    </Col>
                  );
                })}
              </Row>

              <div className="roster-cards-pagination">
                <Pagination
                  current={pagination.current}
                  pageSize={pagination.pageSize}
                  total={pagination.total}
                  showSizeChanger
                  pageSizeOptions={['10', '20', '50']}
                  showTotal={(total, range) => `${range[0]}–${range[1]} of ${total} athletes`}
                  onChange={(page, pageSize) => fetchProfiles(page, pageSize, searchQuery)}
                />
              </div>
            </>
          )}
        </div>
      )}

      <PlayerFormDrawer
        visible={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedPlayer(null);
          if (location.pathname === '/players/register') {
            navigate('/players/view');
          }
        }}
        playerData={selectedPlayer}
        onSuccess={() => fetchProfiles(pagination.current || 1)}
      />

      <Modal
        title={`Manage Roster Status: ${formatDisplayName(statusRecord?.playerName)}`}
        open={isStatusModalOpen}
        onOk={handleUpdateStatus}
        onCancel={() => setIsStatusModalOpen(false)}
        confirmLoading={submittingStatus}
        okText="Update Status"
        destroyOnClose
      >
        <div style={{ margin: '16px 0' }}>
          <p>
            Update the registration status for this athlete profile. Restricting a profile will block login access and
            exclude them from match starting lineups and training attendance rosters.
          </p>
          <Radio.Group
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
            style={{ width: '100%', marginTop: '16px', display: 'flex', justifyContent: 'space-around' }}
          >
            <Radio.Button
              value="ACTIVE"
              style={{
                borderColor: '#52c41a',
                color: newStatus === 'ACTIVE' ? '#fff' : '#52c41a',
                background: newStatus === 'ACTIVE' ? '#52c41a' : undefined,
              }}
            >
              Active
            </Radio.Button>
            <Radio.Button
              value="SUSPENDED"
              style={{
                borderColor: '#fa8c16',
                color: newStatus === 'SUSPENDED' ? '#fff' : '#fa8c16',
                background: newStatus === 'SUSPENDED' ? '#fa8c16' : undefined,
              }}
            >
              Suspended
            </Radio.Button>
            <Radio.Button
              value="DEACTIVATED"
              style={{
                borderColor: '#ff4d4f',
                color: newStatus === 'DEACTIVATED' ? '#fff' : '#ff4d4f',
                background: newStatus === 'DEACTIVATED' ? '#ff4d4f' : undefined,
              }}
            >
              Deactivated
            </Radio.Button>
          </Radio.Group>
        </div>
      </Modal>

      <Modal
        title={`Manage Tuition Discount: ${formatDisplayName(discountRecord?.playerName)}`}
        open={isDiscountModalOpen}
        onOk={handleUpdateDiscount}
        onCancel={() => setIsDiscountModalOpen(false)}
        confirmLoading={submittingDiscount}
        okText="Save Discount"
        destroyOnClose
      >
        <div style={{ margin: '12px 0' }}>
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <div>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                Tuition Discount Status
              </Text>
              <Select
                style={{ width: '100%' }}
                size="large"
                value={discountEnabled ? 'TRUE' : 'FALSE'}
                onChange={(val) => {
                  const enabled = val === 'TRUE';
                  setDiscountEnabled(enabled);
                  if (enabled && discountPercent <= 0) {
                    setDiscountPercent(10);
                  }
                }}
              >
                <Select.Option value="FALSE">No Discount (Full Tuition)</Select.Option>
                <Select.Option value="TRUE">Apply Percentage Discount</Select.Option>
              </Select>
            </div>

            {discountEnabled && (
              <div>
                <Text strong style={{ display: 'block', marginBottom: 6 }}>
                  Discount Percentage (%)
                </Text>
                <InputNumber
                  style={{ width: '100%' }}
                  size="large"
                  min={0}
                  max={100}
                  precision={2}
                  value={discountPercent}
                  onChange={(val) => setDiscountPercent(Number(val ?? 0))}
                  suffix="%"
                  placeholder="e.g. 15"
                />
              </div>
            )}

            {discountPreviewFee && (
              <Alert
                type={discountPreviewFee.pct > 0 ? 'success' : 'info'}
                showIcon
                message={
                  <span>
                    {discountPreviewFee.centreName} Base Fee: <strong>₦{discountPreviewFee.baseFee.toLocaleString()}</strong>
                    {discountPreviewFee.pct > 0 ? (
                      <>
                        {' '}− {discountPreviewFee.pct}% (₦{discountPreviewFee.savings.toLocaleString(undefined, { minimumFractionDigits: 2 })})
                        {' '}→ Net Tuition: <strong>₦{discountPreviewFee.net.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                      </>
                    ) : (
                      <> → Full Tuition: <strong>₦{discountPreviewFee.net.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></>
                    )}
                  </span>
                }
              />
            )}

            <Checkbox
              checked={applyDiscountToActiveInvoice}
              onChange={(e) => setApplyDiscountToActiveInvoice(e.target.checked)}
            >
              Also recalculate current active term&apos;s unsettled tuition invoice
            </Checkbox>
          </Space>
        </div>
      </Modal>

      <Modal
        title={`Transfer Centre: ${formatDisplayName(transferRecord?.playerName)}`}
        open={isTransferModalOpen}
        onOk={handleTransferCentre}
        onCancel={() => setIsTransferModalOpen(false)}
        confirmLoading={submittingTransfer}
        okText="Confirm Transfer"
        destroyOnClose
      >
        <div style={{ margin: '12px 0' }}>
          <p style={{ marginBottom: 12 }}>
            Select the new training centre for this athlete. Existing historical invoices and payments remain attributed
            to their original centre, while future billing will use the new centre&apos;s tuition rate.
          </p>
          <Select
            style={{ width: '100%' }}
            size="large"
            value={targetCentreId || undefined}
            onChange={(val) => setTargetCentreId(val)}
            placeholder="Select destination centre"
          >
            {centres.map((c) => (
              <Select.Option key={c.id} value={c.id}>
                {c.name} (₦{Number(c.defaultTuitionFee).toLocaleString()}/term)
              </Select.Option>
            ))}
          </Select>
        </div>
      </Modal>

      <ConsentFormModal
        visible={consentModalOpen}
        playerId={consentPlayerId}
        onClose={() => {
          setConsentModalOpen(false);
          setConsentPlayerId(null);
        }}
      />
    </div>
  );
};
