import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Input,
  Button,
  Card,
  Row,
  Col,
  Space,
  Typography,
  Tag,
  Select,
  Tooltip,
  Empty,
  message,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  PrinterOutlined,
  PhoneOutlined,
  BankOutlined,
  FileProtectOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import { extractBackendError } from '../../config/errorExtractor';
import {
  fetchConsentForms,
  openConsentFormPrintWindow,
  type ConsentFormSummaryDto,
} from './consentFormApi';
import { ConsentFormModal } from './ConsentFormModal';

const { Text, Title } = Typography;

interface ConsentFormsQueryState {
  page: number;
  pageSize: number;
  search: string;
  revision: number;
}

interface ConsentFormsLoadState {
  requestKey: string;
  forms: ConsentFormSummaryDto[];
  total: number;
}

export const ConsentFormsPage: React.FC = () => {
  const navigate = useNavigate();
  const { centres, selectedCentreId, setSelectedCentreId, isCrossCentre } = useCentre();

  const [searchInput, setSearchInput] = useState('');
  const [queryState, setQueryState] = useState<ConsentFormsQueryState>({
    page: 1,
    pageSize: 20,
    search: '',
    revision: 0,
  });

  const requestKey = `${queryState.page}|${queryState.pageSize}|${queryState.search}|${
    selectedCentreId ?? 'ALL'
  }|${queryState.revision}`;

  const [loadState, setLoadState] = useState<ConsentFormsLoadState>({
    requestKey: '',
    forms: [],
    total: 0,
  });

  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [selectedFormId, setSelectedFormId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchConsentForms({
      search: queryState.search,
      centreId: selectedCentreId,
      page: queryState.page - 1,
      size: queryState.pageSize,
    })
      .then((result) => {
        if (!cancelled) {
          setLoadState({
            requestKey,
            forms: result.content,
            total: result.totalElements,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          message.error(extractBackendError(err).message || 'Failed to load consent forms.');
          setLoadState((prev) => ({
            ...prev,
            requestKey,
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, queryState.page, queryState.pageSize, queryState.search, selectedCentreId]);

  const loading = loadState.requestKey !== requestKey;

  const handleSearch = () => {
    setQueryState((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim(),
      revision: prev.revision + 1,
    }));
  };

  const handleTableChange = (newPagination: TablePaginationConfig) => {
    setQueryState((prev) => ({
      ...prev,
      page: newPagination.current || 1,
      pageSize: newPagination.pageSize || prev.pageSize,
    }));
  };

  const handleReset = () => {
    setSearchInput('');
    setQueryState((prev) => ({
      ...prev,
      page: 1,
      search: '',
      revision: prev.revision + 1,
    }));
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const parsed = new Date(dateStr);
      if (isNaN(parsed.getTime())) return dateStr;
      return parsed.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const columns: ColumnsType<ConsentFormSummaryDto> = [
    {
      title: 'Reference & Date',
      key: 'reference',
      width: 210,
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <Text strong copyable>
            {record.referenceNumber}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Generated {formatDate(record.generatedAt)}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Child / Player',
      key: 'child',
      width: 220,
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <a
            onClick={() => navigate(`/players/profile/${record.playerId}`)}
            style={{ fontWeight: 600 }}
          >
            {record.childFullName}
          </a>
          <Text type="secondary" style={{ fontSize: 12 }}>
            DOB: {formatDate(record.dateOfBirth)}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Training Centre',
      dataIndex: 'centreName',
      key: 'centreName',
      width: 170,
      render: (name: string | null, record) =>
        name ? (
          <Tag color={getCentreTagColor(record.centreCode || name)} icon={<BankOutlined />}>
            {name}
          </Tag>
        ) : (
          <Text type="secondary">Unassigned</Text>
        ),
    },
    {
      title: 'Parent / Guardian',
      key: 'parent',
      width: 220,
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <a onClick={() => navigate(`/dashboard/parents/${record.parentId}`)}>
            {record.parentFullName}
          </a>
          {record.parentPhone && (
            <Space size={4}>
              <PhoneOutlined style={{ color: '#52c41a', fontSize: 12 }} />
              <Text type="secondary" copyable style={{ fontSize: 12 }}>
                {record.parentPhone}
              </Text>
            </Space>
          )}
        </Space>
      ),
    },
    {
      title: 'Media Consent',
      dataIndex: 'mediaConsent',
      key: 'mediaConsent',
      width: 135,
      align: 'center',
      render: (val: boolean | null) => {
        if (val === true) return <Tag color="green">Yes</Tag>;
        if (val === false) return <Tag color="volcano">No</Tag>;
        return <Tag>Pending</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      align: 'center',
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Preview Consent Form">
            <Button
              type="text"
              icon={<EyeOutlined style={{ color: '#1890ff' }} />}
              onClick={() => {
                setSelectedFormId(record.id);
                setPreviewModalOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Open Print-Ready A4 Form">
            <Button
              type="text"
              icon={<PrinterOutlined style={{ color: '#52c41a' }} />}
              onClick={() => openConsentFormPrintWindow({ formId: record.id })}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '4px 0' }}>
      <div
        style={{
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <Space align="center" size={8}>
            <FileProtectOutlined style={{ fontSize: 22, color: '#0a2240' }} />
            <Title level={3} style={{ margin: 0 }}>
              Child Consent Forms
            </Title>
          </Space>
          <Text type="secondary" style={{ display: 'block', marginTop: 4 }}>
            View and print A4 parental consent forms automatically generated when parents register
            children via the Parent Portal.
          </Text>
        </div>
        <Tag color="blue" style={{ fontSize: 13, padding: '4px 10px' }}>
          {loadState.total} Form{loadState.total === 1 ? '' : 's'}
        </Tag>
      </div>

      <Card bordered={false} style={{ marginBottom: '20px' }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} md={isCrossCentre ? 12 : 17}>
            <Input
              placeholder="Search by reference number, child name, parent name, or phone..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onPressEnter={handleSearch}
              size="large"
              allowClear
            />
          </Col>
          {isCrossCentre && (
            <Col xs={24} sm={12} md={6}>
              <Select
                size="large"
                style={{ width: '100%' }}
                value={selectedCentreId === null ? 'ALL' : selectedCentreId}
                onChange={(val) => {
                  setSelectedCentreId(val === 'ALL' ? null : Number(val));
                  setQueryState((prev) => ({ ...prev, page: 1 }));
                }}
                placeholder="Filter by Training Centre"
              >
                <Select.Option value="ALL">All Centres</Select.Option>
                {centres.map((c) => (
                  <Select.Option key={c.id} value={c.id}>
                    {c.name}
                  </Select.Option>
                ))}
              </Select>
            </Col>
          )}
          <Col xs={24} sm={12} md={6}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                type="primary"
                size="large"
                icon={<SearchOutlined />}
                onClick={handleSearch}
                style={{ flexGrow: 1 }}
              >
                Search
              </Button>
              <Tooltip title="Reset search">
                <Button size="large" icon={<ReloadOutlined />} onClick={handleReset} />
              </Tooltip>
            </div>
          </Col>
        </Row>
      </Card>

      <Card bordered={false}>
        <Table
          columns={columns}
          dataSource={loadState.forms}
          rowKey="id"
          pagination={{
            current: queryState.page,
            pageSize: queryState.pageSize,
            total: loadState.total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
            showTotal: (total, range) => `${range[0]}–${range[1]} of ${total} consent forms`,
          }}
          loading={loading}
          onChange={handleTableChange}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty
                description="No generated child consent forms match your filters."
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Card>

      <ConsentFormModal
        visible={previewModalOpen}
        formId={selectedFormId}
        onClose={() => {
          setPreviewModalOpen(false);
          setSelectedFormId(null);
        }}
      />
    </div>
  );
};
