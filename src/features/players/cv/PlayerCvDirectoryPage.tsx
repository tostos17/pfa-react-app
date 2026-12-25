import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  EditOutlined,
  FileTextOutlined,
  PrinterOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { useCentre, getCentreTagColor } from '../../../context/CentreContext';
import { extractBackendError } from '../../../config/errorExtractor';
import {
  fetchPlayerCvRoster,
  openPlayerCvPrintWindow,
  type PlayerCvRosterItemDto,
} from './playerCvApi';
import './PlayerCv.scss';

const { Title, Text } = Typography;

export const PlayerCvDirectoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { centres } = useCentre();

  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [centreFilter, setCentreFilter] = useState<number | undefined>(undefined);
  const [cvStatusFilter, setCvStatusFilter] = useState<'ALL' | 'CUSTOMIZED' | 'AUTO'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [refreshTick, setRefreshTick] = useState(0);

  const requestKey = `${searchTerm}|${centreFilter ?? 'ALL'}|${cvStatusFilter}|${page}|${pageSize}|${refreshTick}`;
  const [loadState, setLoadState] = useState<{
    requestKey: string;
    items: PlayerCvRosterItemDto[];
    total: number;
  }>({ requestKey: '', items: [], total: 0 });

  useEffect(() => {
    let cancelled = false;
    const hasCustomCv =
      cvStatusFilter === 'CUSTOMIZED' ? true : cvStatusFilter === 'AUTO' ? false : undefined;

    fetchPlayerCvRoster({
      search: searchTerm,
      centreId: centreFilter,
      hasCustomCv,
      page: page - 1,
      size: pageSize,
    })
      .then((res) => {
        if (!cancelled) {
          setLoadState({
            requestKey,
            items: res.content,
            total: res.totalElements,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          message.error(extractBackendError(err).message || 'Failed to load player CV roster.');
          setLoadState((prev) => ({ ...prev, requestKey }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, searchTerm, centreFilter, cvStatusFilter, page, pageSize]);

  const loading = loadState.requestKey !== requestKey;

  const handleSearch = () => {
    setPage(1);
    setSearchTerm(searchInput.trim());
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setPage(pagination.current || 1);
    setPageSize(pagination.pageSize || 20);
  };

  const columns: ColumnsType<PlayerCvRosterItemDto> = [
    {
      title: 'Player',
      key: 'player',
      render: (_, record) => (
        <Space size={12}>
          <Avatar src={record.passportUrl || undefined} icon={<UserOutlined />} size={42} />
          <Space direction="vertical" size={0}>
            <Text strong>{record.fullName}</Text>
            <Space size={4} wrap>
              <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                {record.position || 'UNASSIGNED'}
              </Tag>
              <Tag style={{ marginInlineEnd: 0 }}>{record.category}</Tag>
            </Space>
          </Space>
        </Space>
      ),
    },
    {
      title: 'Centre',
      key: 'centre',
      width: 170,
      render: (_, record) =>
        record.centreName ? (
          <Tag color={getCentreTagColor(record.centreCode || record.centreName)}>
            {record.centreName}
          </Tag>
        ) : (
          '—'
        ),
    },
    {
      title: 'Joined Academy',
      key: 'joined',
      width: 165,
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{record.joinedMonthYear}</Text>
          {record.isJoinedDateOverridden && (
            <Text type="secondary" style={{ fontSize: 11 }}>
              Custom override
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Caps',
      dataIndex: 'totalCaps',
      key: 'totalCaps',
      align: 'center',
      width: 85,
      render: (val: number) => <Text strong>{val}</Text>,
    },
    {
      title: 'Goals',
      dataIndex: 'totalGoals',
      key: 'totalGoals',
      align: 'center',
      width: 85,
      render: (val: number) => <Text strong>{val}</Text>,
    },
    {
      title: 'Assists',
      dataIndex: 'totalAssists',
      key: 'totalAssists',
      align: 'center',
      width: 85,
      render: (val: number) => <Text strong>{val}</Text>,
    },
    {
      title: 'CV Status',
      key: 'status',
      width: 155,
      render: (_, record) =>
        record.hasCustomCv ? (
          <Tooltip title={record.referenceCode ? `Ref: ${record.referenceCode}` : undefined}>
            <Tag color="green">Customized</Tag>
          </Tooltip>
        ) : (
          <Tag color="default">Auto-Ready</Tag>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 210,
      align: 'right',
      render: (_, record) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/players/cv-builder/${record.id}`)}
          >
            Build CV
          </Button>
          <Button
            size="small"
            icon={<PrinterOutlined />}
            onClick={() => openPlayerCvPrintWindow(record.id)}
          >
            Print / PDF
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="player-cv-page">
      <div className="cv-page-header">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            <FileTextOutlined style={{ marginRight: 10, color: '#0a2240' }} />
            Player Football CV Builder
          </Title>
          <Text type="secondary">
            Build, customize, and print official scouting CVs powered by live academy tenure, caps, goals, physicals, and technical assessments.
          </Text>
        </div>
        <Button
          icon={<ReloadOutlined />}
          loading={loading}
          onClick={() => setRefreshTick((prev) => prev + 1)}
        >
          Refresh
        </Button>
      </div>

      <Card className="cv-card" style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} md={10} lg={9}>
            <Input
              allowClear
              placeholder="Search player name, position, category, centre, or CV ref..."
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
          <Col xs={12} md={6} lg={5}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="Filter by Centre"
              value={centreFilter}
              onChange={(val) => {
                setPage(1);
                setCentreFilter(val);
              }}
              options={centres.map((c) => ({ label: c.name, value: Number(c.id) }))}
            />
          </Col>
          <Col xs={12} md={5} lg={5}>
            <Select
              style={{ width: '100%' }}
              value={cvStatusFilter}
              onChange={(val) => {
                setPage(1);
                setCvStatusFilter(val);
              }}
              options={[
                { label: 'All Players', value: 'ALL' },
                { label: 'Customized CVs', value: 'CUSTOMIZED' },
                { label: 'Auto-Ready Only', value: 'AUTO' },
              ]}
            />
          </Col>
          <Col xs={24} md={3} lg={5}>
            <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch} block>
              Search
            </Button>
          </Col>
        </Row>
      </Card>

      <Card className="cv-card">
        <Table<PlayerCvRosterItemDto>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={loadState.items}
          scroll={{ x: 960 }}
          locale={{ emptyText: <Empty description="No players matched your filter." /> }}
          pagination={{
            current: page,
            pageSize,
            total: loadState.total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
            showTotal: (t, range) => `${range[0]}-${range[1]} of ${t} players`,
          }}
          onChange={handleTableChange}
        />
      </Card>
    </div>
  );
};
