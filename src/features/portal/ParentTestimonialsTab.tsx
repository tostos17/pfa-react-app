import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Rate,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  EyeInvisibleOutlined,
  MessageOutlined,
  PlusOutlined,
  StarFilled,
} from '@ant-design/icons';
import { apiClient } from '../../config/axios';
import type {
  AdminTestimonial,
  ParentTestimonialsResponse,
} from '../testimonials/types';
import './ParentTestimonialsTab.scss';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

const RATING_TOOLTIPS = ['Poor', 'Fair', 'Good', 'Very Good', 'Outstanding'];
const DEFAULT_CATEGORIES = ['U10', 'U13', 'U15'];

interface CentreOption {
  id: number;
  code: string;
  name: string;
}

const getStatusBadge = (item: AdminTestimonial) => {
  if (item.status === 'APPROVED') {
    if (item.isActive) {
      return { color: 'green', icon: <CheckCircleOutlined />, label: 'Published on Website' };
    }
    return { color: 'default', icon: <EyeInvisibleOutlined />, label: 'Approved (Hidden)' };
  }
  if (item.status === 'REJECTED') {
    return { color: 'red', icon: <CloseCircleOutlined />, label: 'Needs Revision' };
  }
  return { color: 'blue', icon: <ClockCircleOutlined />, label: 'Pending Review' };
};

export const ParentTestimonialsTab: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<ParentTestimonialsResponse | null>(null);
  const [allCentres, setAllCentres] = useState<CentreOption[]>([]);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<AdminTestimonial | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [form] = Form.useForm();

  const fetchParentTestimonials = useCallback(async () => {
    setLoading(true);
    try {
      const [testRes, centreRes] = await Promise.allSettled([
        apiClient.get('/portal/parent/testimonials'),
        apiClient.get('/centres'),
      ]);

      if (testRes.status === 'fulfilled') {
        const body = testRes.value.data?.body || testRes.value.data;
        setData(body);
      } else {
        message.error('Failed to load your testimonials.');
      }

      if (centreRes.status === 'fulfilled') {
        const list = centreRes.value.data?.body || centreRes.value.data || [];
        if (Array.isArray(list)) {
          setAllCentres(list);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchParentTestimonials();
  }, [fetchParentTestimonials]);

  const centreOptions: CentreOption[] =
    allCentres.length > 0 ? allCentres : data?.defaults?.centres || [];

  const categoryOptions: string[] = Array.from(
    new Set([...(data?.defaults?.categories || []), ...DEFAULT_CATEGORIES])
  );

  // Populate form values AFTER the modal has mounted the Form instance
  useEffect(() => {
    if (!modalOpen) return;
    setSubmitError(null);
    if (editingItem) {
      form.setFieldsValue({
        authorName: editingItem.authorName,
        authorRole: editingItem.authorRole || '',
        centreId: editingItem.centreId ?? undefined,
        playerCategory: editingItem.playerCategory ?? undefined,
        rating: editingItem.rating || 5,
        headline: editingItem.headline || '',
        content: editingItem.content,
        consentGiven: Boolean(editingItem.consentGiven),
      });
    } else {
      form.setFieldsValue({
        authorName: data?.defaults?.authorName || '',
        authorRole: data?.defaults?.authorRole || '',
        centreId: data?.defaults?.centreId ?? undefined,
        playerCategory: data?.defaults?.playerCategory ?? undefined,
        rating: 5,
        headline: '',
        content: '',
        consentGiven: true,
      });
    }
  }, [modalOpen, editingItem, data, form]);

  const openCreateModal = () => {
    setEditingItem(null);
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: AdminTestimonial) => {
    setEditingItem(item);
    setSubmitError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (values: any) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        authorName: values.authorName?.trim(),
        authorRole: values.authorRole?.trim() || null,
        centreId: values.centreId ?? null,
        playerCategory: values.playerCategory || null,
        rating: values.rating || 5,
        headline: values.headline?.trim() || null,
        content: values.content?.trim(),
        consentGiven: Boolean(values.consentGiven),
      };

      if (editingItem) {
        const res = await apiClient.put(`/portal/parent/testimonials/${editingItem.id}`, payload);
        message.success(res.data?.message || 'Testimonial updated and submitted for review.');
      } else {
        const res = await apiClient.post('/portal/parent/testimonials', payload);
        message.success(res.data?.message || 'Testimonial submitted for academy review!');
      }

      setModalOpen(false);
      setEditingItem(null);
      form.resetFields();
      await fetchParentTestimonials();
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to save testimonial. Please check your input and try again.';
      setSubmitError(errMsg);
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinishFailed = (errorInfo: any) => {
    const firstErr = errorInfo?.errorFields?.[0];
    if (firstErr?.name) {
      form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center' });
    }
    const errMsg = firstErr?.errors?.[0] || 'Please complete all required fields before submitting.';
    setSubmitError(errMsg);
    message.warning(errMsg);
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await apiClient.delete(`/portal/parent/testimonials/${id}`);
      message.success('Testimonial deleted.');
      await fetchParentTestimonials();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to delete testimonial.');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <Spin tip="Loading your testimonials..." />
      </div>
    );
  }

  const items = data?.items || [];
  const limits = data?.limits || { maxPerParent: 5, used: items.length, remaining: Math.max(0, 5 - items.length) };

  return (
    <div className="parent-testimonials-tab">
      <Card className="portal-premium-card pt-hero-card">
        <div className="pt-hero-row">
          <div>
            <Title level={4} style={{ margin: '0 0 6px' }}>
              <MessageOutlined style={{ color: '#d9232a', marginRight: 8 }} />
              Share Your Pioneers Academy Experience
            </Title>
            <Text type="secondary" style={{ display: 'block', maxWidth: 680 }}>
              Tell other families what your child has gained from Pioneers Football Academy — coaching quality,
              discipline, confidence, or communication. Submitted stories are reviewed by our academy team before
              appearing on the public website.
            </Text>
            <div style={{ marginTop: 10 }}>
              <Tag color="blue">
                {limits.used} of {limits.maxPerParent} testimonials used
              </Tag>
              <Tag color="green">Verified Academy Parent Badge Included</Tag>
            </div>
          </div>

          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            disabled={limits.remaining <= 0}
            onClick={openCreateModal}
          >
            Write a Testimonial
          </Button>
        </div>
      </Card>

      {items.length === 0 ? (
        <Card className="portal-premium-card" style={{ marginTop: 20 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="You haven't submitted a parent testimonial yet. Share your family's story with prospective parents!"
          >
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
              Share Your First Testimonial
            </Button>
          </Empty>
        </Card>
      ) : (
        <Row gutter={[20, 20]} style={{ marginTop: 20 }}>
          {items.map((item) => {
            const badge = getStatusBadge(item);
            return (
              <Col xs={24} lg={12} key={item.id}>
                <Card
                  className="portal-premium-card pt-item-card"
                  actions={[
                    <Button
                      key="edit"
                      type="link"
                      icon={<EditOutlined />}
                      onClick={() => openEditModal(item)}
                    >
                      Edit
                    </Button>,
                    <Popconfirm
                      key="delete"
                      title="Delete this testimonial?"
                      description="This will remove it from both your portal and the website."
                      okText="Delete"
                      okType="danger"
                      onConfirm={() => handleDelete(item.id)}
                    >
                      <Button
                        type="link"
                        danger
                        icon={<DeleteOutlined />}
                        loading={deletingId === item.id}
                      >
                        Delete
                      </Button>
                    </Popconfirm>,
                  ]}
                >
                  <div className="pt-card-top">
                    <Space size={6} wrap>
                      <Tag color={badge.color} icon={badge.icon} style={{ margin: 0 }}>
                        {badge.label}
                      </Tag>
                      {item.isFeatured && item.isPubliclyVisible && (
                        <Tag color="gold" icon={<StarFilled />} style={{ margin: 0 }}>
                          Featured
                        </Tag>
                      )}
                      {item.centreName && (
                        <Tag color="geekblue" icon={<EnvironmentOutlined />} style={{ margin: 0 }}>
                          {item.centreName}
                        </Tag>
                      )}
                      {item.playerCategory && (
                        <Tag style={{ margin: 0 }}>{item.playerCategory}</Tag>
                      )}
                    </Space>
                    <Rate disabled value={item.rating} style={{ fontSize: 14 }} />
                  </div>

                  {item.headline && (
                    <Title level={5} style={{ margin: '12px 0 6px' }}>
                      {item.headline}
                    </Title>
                  )}

                  <Paragraph className="pt-quote-body">&ldquo;{item.content}&rdquo;</Paragraph>

                  <div className="pt-author-meta">
                    <Text strong>{item.authorName}</Text>
                    {item.authorRole && (
                      <Text type="secondary"> • {item.authorRole}</Text>
                    )}
                    <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>
                      Submitted on{' '}
                      {new Date(item.createdAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </div>

                  {item.status === 'REJECTED' && item.moderationNote && (
                    <Alert
                      type="warning"
                      showIcon
                      style={{ marginTop: 12 }}
                      title="Academy Review Note"
                      description={item.moderationNote}
                    />
                  )}
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      {/* Create / Edit Modal */}
      <Modal
        title={editingItem ? 'Edit Your Testimonial' : 'Submit a Parent Testimonial'}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        footer={null}
        width={620}
        destroyOnHidden
      >
        {submitError && (
          <Alert
            type="error"
            showIcon
            closable
            onClose={() => setSubmitError(null)}
            style={{ marginBottom: 16 }}
            title={submitError}
          />
        )}

        {editingItem && editingItem.status === 'APPROVED' && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            title="Saving changes will move this testimonial back to Pending Review until re-approved by the academy."
          />
        )}

        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          onFinishFailed={handleFinishFailed}
          initialValues={{ rating: 5, consentGiven: true }}
        >
          <Form.Item
            name="rating"
            label="Overall Experience Rating"
            rules={[{ required: true, message: 'Please select a star rating.' }]}
          >
            <Rate tooltips={RATING_TOOLTIPS} />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="authorName"
                label="Public Display Name"
                tooltip="Choose how your name appears publicly on the website (e.g., Mrs. Adeola O.)."
                rules={[
                  { required: true, message: 'Please enter your display name.' },
                  { min: 2, max: 120, message: 'Must be between 2 and 120 characters.' },
                ]}
              >
                <Input placeholder="e.g. Mrs. Adeola Ogunleye" maxLength={120} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="authorRole"
                label="Role / Relationship (Optional)"
                rules={[{ max: 120, message: 'At most 120 characters.' }]}
              >
                <Input placeholder="e.g. Mother of U13 Player" maxLength={120} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="centreId" label="Academy Centre (Optional)">
                <Select allowClear placeholder="Select centre">
                  {centreOptions.map((c) => (
                    <Option key={c.id} value={c.id}>
                      {c.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="playerCategory" label="Player Age Category (Optional)">
                <Select allowClear placeholder="Select category">
                  {categoryOptions.map((cat) => (
                    <Option key={cat} value={cat}>
                      {cat}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="headline"
            label="Short Headline (Optional)"
            rules={[{ max: 160, message: 'At most 160 characters.' }]}
          >
            <Input
              placeholder="e.g. Huge improvement in discipline and confidence!"
              maxLength={160}
            />
          </Form.Item>

          <Form.Item
            name="content"
            label="Your Testimonial"
            rules={[
              { required: true, message: 'Please share your experience.' },
              {
                validator: (_, val) => {
                  const len = (val || '').trim().length;
                  if (len < 20) {
                    return Promise.reject(
                      new Error('Please write at least 20 characters so families can read your full story.')
                    );
                  }
                  if (len > 1000) {
                    return Promise.reject(new Error('Must be at most 1000 characters.'));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input.TextArea
              rows={5}
              showCount
              maxLength={1000}
              placeholder="Share what you appreciate most about Pioneers Football Academy — the coaches, your child's progress, communication, or matchday experience..."
            />
          </Form.Item>

          <Form.Item
            name="consentGiven"
            valuePropName="checked"
            rules={[
              {
                validator: (_, value) =>
                  value
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error('Please confirm consent to publish your testimonial on the website.')
                      ),
              },
            ]}
          >
            <Checkbox>
              I consent to Pioneers Football Academy displaying my display name, role, and testimonial on its
              official website.
            </Checkbox>
          </Form.Item>

          <div style={{ textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingItem ? 'Save & Resubmit' : 'Submit Testimonial'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
