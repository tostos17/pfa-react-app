import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Input, Avatar, Tag, Card, Row, Col, Space, Typography, Button, message, Tooltip, Modal, Radio, Select } from 'antd';
import { SearchOutlined, ReloadOutlined, UserOutlined, EyeOutlined, PlusOutlined, EditOutlined, SolutionOutlined, SwapOutlined, BankOutlined } from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { apiClient } from '../../config/axios';
import { PlayerFormDrawer } from './PlayerFormDrawer';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import './PlayerRoster.scss';

const { Text, Title } = Typography;

// Exactly matches the backend PlayerProfileResponse payload mapping structure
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
}

export const PlayerRoster: React.FC = () => {
  const { centres, selectedCentreId, setSelectedCentreId, isCrossCentre } = useCentre();
  const [profiles, setProfiles] = useState<PlayerProfileResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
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
      message.success(`Transferred ${transferRecord.playerName} to new centre successfully.`);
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
      const playerDbId = (statusRecord as any).id;
      if (!playerDbId) {
        throw new Error("Missing player database ID.");
      }

      await apiClient.put(`/players/${playerDbId}/status`, { status: newStatus });
      message.success(`Status for ${statusRecord.playerName} updated to ${newStatus}.`);
      setIsStatusModalOpen(false);
      fetchProfiles(pagination.current || 1);
    } catch (err: any) {
      console.error(err);
      message.error(err.response?.data?.message || 'Failed to update player status.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const navigate = useNavigate();

  const [pagination, setPagination] = useState<TablePaginationConfig>({
    current: 1,
    pageSize: 10,
    total: 0,
    showSizeChanger: true,
    pageSizeOptions: ['10', '20', '50'],
  });

  const fetchProfiles = useCallback(async (page = 1, size = pagination.pageSize || 10, search = searchQuery, centreOverride?: number | null) => {
    setLoading(true);
    try {
      const effectiveCentreId = centreOverride !== undefined ? centreOverride : selectedCentreId;
      // Direct integration with backend: PlayerProfileController.getPlayerProfiles
      const response = await apiClient.get('/players/profile/all', {
        params: {
          search: search || undefined,
          centreId: effectiveCentreId || undefined,
          pageNumber: page - 1, // Backend handles 0-indexed pagination
          pageSize: size,
        },
      });

      const apiResponse = response.data;
      if (apiResponse.success && apiResponse.body) {
        setProfiles(apiResponse.body.content || []);
        setPagination(prev => ({
          ...prev,
          current: page,
          pageSize: size,
          total: apiResponse.body.totalElements || 0,
        }));
      } else {
        message.error(apiResponse.message || 'Failed to fetch roster details.');
      }
    } catch (error) {
      message.error('Connection failed while retrieving player profile matrices.');
    } finally {
      setLoading(false);
    }
  }, [pagination.pageSize, searchQuery, selectedCentreId]);

  useEffect(() => {
    fetchProfiles(1, pagination.pageSize || 10, searchQuery, selectedCentreId);
  }, [selectedCentreId]);

  const handleTableChange = (newPagination: TablePaginationConfig) => {
    fetchProfiles(newPagination.current || 1, newPagination.pageSize || 10, searchQuery);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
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

  const getDominantFootTag = (foot: string) => {
    const normalize = foot?.toUpperCase();
    if (normalize === 'RIGHT') return <Tag color="blue">Right</Tag>;
    if (normalize === 'LEFT') return <Tag color="orange">Left</Tag>;
    return <Tag color="default">{foot || '—'}</Tag>;
  };

  const columns: ColumnsType<PlayerProfileResponse> = [
    {
      title: 'Photo',
      dataIndex: 'photo',
      key: 'photo',
      width: 75,
      fixed: 'left',
      render: (url: string) => (
        <Avatar src={url} icon={<UserOutlined />} size={44} className="roster-avatar-frame" />
      ),
    },
    {
      title: 'Athlete Name',
      dataIndex: 'playerName',
      key: 'playerName',
      fixed: 'left',
      sorter: (a, b) => a.playerName.localeCompare(b.playerName),
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Squad #',
      dataIndex: 'preferredJerseyNumber',
      key: 'preferredJerseyNumber',
      align: 'center',
      width: 95,
      render: (num) => num ? <Tag color="black" style={{fontWeight: 'bold'}}>{`# ${num}`}</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: 'Age Metric',
      dataIndex: 'age',
      key: 'age',
      width: 140,
    },
    {
      title: 'Position',
      dataIndex: 'position',
      key: 'position',
      render: (pos: string) => <Tag color="geekblue">{pos || 'UNASSIGNED'}</Tag>,
    },
    {
      title: 'Foot',
      dataIndex: 'dominantFoot',
      key: 'dominantFoot',
      width: 90,
      render: (foot: string) => getDominantFootTag(foot),
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (cat: string) => cat ? <Tag color="purple">{cat}</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: 'Centre',
      dataIndex: 'centreName',
      key: 'centreName',
      width: 145,
      render: (name: string | null, record) =>
        name ? (
          <Tag color={getCentreTagColor(record.centreCode || name)} icon={<BankOutlined />}>
            {name}
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED') => {
        let color = 'green';
        if (status === 'SUSPENDED') color = 'orange';
        if (status === 'DEACTIVATED') color = 'volcano';
        return <Tag color={color}>{status || 'ACTIVE'}</Tag>;
      }
    },
    {
      title: 'Biometrics',
      key: 'biometrics',
      width: 130,
      render: (_, record) => (
        <Space direction="vertical" size={0} className="biometric-text-stack">
          <span><Text type="secondary">H:</Text> {record.heightCm ? `${record.heightCm} cm` : '—'}</span>
          <span><Text type="secondary">W:</Text> {record.weightKg ? `${record.weightKg} kg` : '—'}</span>
        </Space>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 160,
      align: 'center',
      fixed: 'right',
      render: (_, record) => (
        <Space size="middle">
          <Tooltip title="View Profile Analytics">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/players/profile/${record.playerId}`)}
            />
          </Tooltip>
          <Tooltip title="Modify Profile Drawer">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => openEditDrawer(record)}
            />
          </Tooltip>
          <Tooltip title="Manage Status">
            <Button
              type="text"
              icon={<SolutionOutlined />}
              onClick={() => openStatusModal(record)}
            />
          </Tooltip>
          {isCrossCentre && (
            <Tooltip title="Transfer Centre">
              <Button
                type="text"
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
      <div className="roster-view-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>Academy Roster Management</Title>
          <Text type="secondary">Monitor active squad metrics, biographical details, and athletic performance classes.</Text>
        </div>
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          size="large" 
          onClick={openCreateDrawer}
        >
          Add Athlete Profile
        </Button>
      </div>

      <Card className="roster-filter-card" bordered={false}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={isCrossCentre ? 10 : 16} md={isCrossCentre ? 12 : 18} lg={isCrossCentre ? 14 : 20}>
            <Input
              placeholder="Search across athlete names, categories, centre, or parent phone..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onPressEnter={() => fetchProfiles(1)}
              size="large"
              allowClear
            />
          </Col>
          {isCrossCentre && (
            <Col xs={24} sm={6} md={6} lg={6}>
              <Select
                size="large"
                style={{ width: '100%' }}
                value={selectedCentreId === null ? 'ALL' : selectedCentreId}
                onChange={(val) => setSelectedCentreId(val === 'ALL' ? null : Number(val))}
                placeholder="Filter by Centre"
              >
                <Select.Option value="ALL">All Centres</Select.Option>
                {centres.map((c) => (
                  <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>
                ))}
              </Select>
            </Col>
          )}
          <Col xs={24} sm={8} md={6} lg={4}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button type="primary" onClick={() => fetchProfiles(1)} size="large" block>
                Filter
              </Button>
              <Button onClick={handleClearFilters} size="large" icon={<ReloadOutlined />} />
            </Space>
          </Col>
        </Row>
      </Card>

      <div className="roster-table-scroll-container">
        <Table
          columns={columns}
          dataSource={profiles}
          rowKey="playerId"
          pagination={pagination}
          loading={loading}
          onChange={handleTableChange}
          bordered={false}
          scroll={{ x: 1100 }}
          className="premium-roster-table"
        />
      </div>

      <PlayerFormDrawer
        visible={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedPlayer(null);
        }}
        playerData={selectedPlayer}
        onSuccess={() => fetchProfiles(pagination.current || 1)}
      />

      <Modal
        title={`Manage Roster Status: ${statusRecord?.playerName}`}
        open={isStatusModalOpen}
        onOk={handleUpdateStatus}
        onCancel={() => setIsStatusModalOpen(false)}
        confirmLoading={submittingStatus}
        okText="Update Status"
        destroyOnClose
      >
        <div style={{ margin: '16px 0' }}>
          <p>Update the registration status for this athlete profile. Restricting a profile will block login access and exclude them from match starting lineups and training attendance rosters.</p>
          <Radio.Group 
            value={newStatus} 
            onChange={(e) => setNewStatus(e.target.value)}
            style={{ width: '100%', marginTop: '16px', display: 'flex', justifyContent: 'space-around' }}
          >
            <Radio.Button value="ACTIVE" style={{ borderColor: '#52c41a', color: newStatus === 'ACTIVE' ? '#fff' : '#52c41a', background: newStatus === 'ACTIVE' ? '#52c41a' : undefined }}>
              Active
            </Radio.Button>
            <Radio.Button value="SUSPENDED" style={{ borderColor: '#fa8c16', color: newStatus === 'SUSPENDED' ? '#fff' : '#fa8c16', background: newStatus === 'SUSPENDED' ? '#fa8c16' : undefined }}>
              Suspended
            </Radio.Button>
            <Radio.Button value="DEACTIVATED" style={{ borderColor: '#ff4d4f', color: newStatus === 'DEACTIVATED' ? '#fff' : '#ff4d4f', background: newStatus === 'DEACTIVATED' ? '#ff4d4f' : undefined }}>
              Deactivated
            </Radio.Button>
          </Radio.Group>
        </div>
      </Modal>

      <Modal
        title={`Transfer Centre: ${transferRecord?.playerName}`}
        open={isTransferModalOpen}
        onOk={handleTransferCentre}
        onCancel={() => setIsTransferModalOpen(false)}
        confirmLoading={submittingTransfer}
        okText="Confirm Transfer"
        destroyOnClose
      >
        <div style={{ margin: '12px 0' }}>
          <p style={{ marginBottom: 12 }}>
            Select the new training centre for this athlete. Existing historical invoices and payments remain attributed to their original centre, while future billing will use the new centre&apos;s tuition rate.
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
    </div>
  );
};