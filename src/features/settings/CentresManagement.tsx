import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Tag, Space, Modal, Form, Input, InputNumber, Switch, Typography, message } from 'antd';
import { PlusOutlined, EditOutlined, BankOutlined, ReloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { apiClient } from '../../config/axios';
import { extractBackendError } from '../../config/errorExtractor';
import { useCentre, getCentreTagColor, type CentreDTO } from '../../context/CentreContext';

const { Title, Text } = Typography;

export const CentresManagement: React.FC = () => {
  const { refreshCentres } = useCentre();
  const [centres, setCentres] = useState<CentreDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingCentre, setEditingCentre] = useState<CentreDTO | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [form] = Form.useForm();

  const fetchCentres = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/centres?includeInactive=true');
      const data = res.data?.body || res.data || [];
      setCentres(Array.isArray(data) ? data : []);
    } catch {
      message.error('Failed to load academy centres.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCentres();
  }, []);

  const openCreateModal = () => {
    setEditingCentre(null);
    form.resetFields();
    form.setFieldsValue({ isActive: true, defaultTuitionFee: 20000 });
    setModalOpen(true);
  };

  const openEditModal = (centre: CentreDTO) => {
    setEditingCentre(centre);
    form.setFieldsValue({
      code: centre.code,
      name: centre.name,
      defaultTuitionFee: centre.defaultTuitionFee,
      phone: centre.phone || '',
      address: centre.address || '',
      isActive: centre.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      if (editingCentre) {
        await apiClient.put(`/centres/${editingCentre.id}`, values);
        message.success(`Updated '${values.name}' successfully.`);
      } else {
        await apiClient.post('/centres', values);
        message.success(`Created '${values.name}' successfully.`);
      }
      setModalOpen(false);
      await fetchCentres();
      await refreshCentres();
    } catch (err) {
      message.error(extractBackendError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<CentreDTO> = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: 110,
      render: (code: string) => <Tag color={getCentreTagColor(code)} style={{ fontWeight: 700 }}>{code}</Tag>,
    },
    {
      title: 'Centre Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Default Term Tuition',
      dataIndex: 'defaultTuitionFee',
      key: 'defaultTuitionFee',
      align: 'right',
      render: (fee: number) => (
        <Text strong style={{ color: '#059669' }}>
          ₦{Number(fee || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </Text>
      ),
    },
    {
      title: 'Phone',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone: string | null) => phone || <Text type="secondary">—</Text>,
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
      render: (addr: string | null) => addr || <Text type="secondary">—</Text>,
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 110,
      render: (active: boolean) => <Tag color={active ? 'green' : 'red'}>{active ? 'ACTIVE' : 'INACTIVE'}</Tag>,
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'center',
      width: 110,
      render: (_, record) => (
        <Button type="link" icon={<EditOutlined />} onClick={() => openEditModal(record)}>
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <Space align="center">
          <BankOutlined style={{ fontSize: 28, color: '#1890ff' }} />
          <div>
            <Title level={3} style={{ margin: 0 }}>Academy Centres Configuration</Title>
            <Text type="secondary">Manage branch centres, contact addresses, and per-centre default term tuition fees.</Text>
          </div>
        </Space>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchCentres} loading={loading}>Refresh</Button>
          <Button type="primary" icon={<PlusOutlined />} size="large" onClick={openCreateModal}>
            Add New Centre
          </Button>
        </Space>
      </div>

      <Card bordered={false} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <Table
          columns={columns}
          dataSource={centres}
          rowKey="id"
          loading={loading}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <Modal
        title={editingCentre ? `Edit Centre — ${editingCentre.name}` : 'Add New Academy Centre'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="Centre Name"
            rules={[{ required: true, message: 'Centre name is required.' }]}
          >
            <Input placeholder="e.g. Agbede Centre" />
          </Form.Item>

          <Form.Item
            name="code"
            label="Short Code"
            tooltip="Used for badges and player account ID prefixes (e.g. OWU, AGB)."
            rules={[
              { required: true, message: 'Short code is required.' },
              { max: 10, message: 'Max 10 characters.' },
            ]}
          >
            <Input placeholder="e.g. AGB" style={{ textTransform: 'uppercase' }} />
          </Form.Item>

          <Form.Item
            name="defaultTuitionFee"
            label="Default Term Tuition Fee (₦)"
            tooltip="Automatically applied when generating term tuition invoices for players registered at this centre."
            rules={[{ required: true, message: 'Default tuition fee is required.' }]}
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              formatter={(value) => `₦ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => (value ? value.replace(/₦\s?|(,*)/g, '') : '') as any}
            />
          </Form.Item>

          <Form.Item name="phone" label="Centre Contact Phone (Optional)">
            <Input placeholder="e.g. +234 803 762 9350" />
          </Form.Item>

          <Form.Item name="address" label="Centre Address (Optional)">
            <Input.TextArea rows={2} placeholder="Full branch pitch / office address..." />
          </Form.Item>

          {editingCentre && (
            <Form.Item name="isActive" label="Active Status" valuePropName="checked">
              <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
            </Form.Item>
          )}

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 20 }}>
            <Space>
              <Button onClick={() => setModalOpen(false)} disabled={submitting}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingCentre ? 'Save Changes' : 'Create Centre'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
