import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Col,
  Divider,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Rate,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message,
} from 'antd';
import type { UploadFile } from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  MessageOutlined,
  PictureOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateFilled,
  SearchOutlined,
  StarFilled,
  StarOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { apiClient } from '../../config/axios';
import { useCentre } from '../../context/CentreContext';
import { PublicTestimonials } from '../home/PublicTestimonials';
import type {
  AdminTestimonial,
  TestimonialStatus,
  TestimonialSummaryStats,
} from '../testimonials/types';
import './TestimonialManager.scss';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

const RATING_TOOLTIPS = ['Poor', 'Fair', 'Good', 'Very Good', 'Outstanding'];
const DEFAULT_CATEGORIES = ['U10', 'U13', 'U15'];

const EMPTY_SUMMARY: TestimonialSummaryStats = {
  total: 0,
  live: 0,
  approved: 0,
  pending: 0,
  rejected: 0,
  featured: 0,
  averageRating: 0,
};

const getStatusTag = (item: AdminTestimonial) => {
  if (item.status === 'APPROVED') {
    return item.isActive
      ? { color: 'green', label: 'Live on Website' }
      : { color: 'default', label: 'Approved (Hidden)' };
  }
  if (item.status === 'REJECTED') {
    return { color: 'red', label: 'Rejected' };
  }
  return { color: 'gold', label: 'Pending Review' };
};

export const TestimonialManager: React.FC = () => {
  const { centres, selectedCentreId } = useCentre();
  const [items, setItems] = useState<AdminTestimonial[]>([]);
  const [summary, setSummary] = useState<TestimonialSummaryStats>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState<boolean>(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | TestimonialStatus>('ALL');
  const [centreFilter, setCentreFilter] = useState<number | 'ALL'>(
    selectedCentreId ?? 'ALL'
  );
  const [featuredOnly, setFeaturedOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Action busy states
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reordering, setReordering] = useState<boolean>(false);

  // Add / Edit Modal
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<AdminTestimonial | null>(null);
  const [avatarFileList, setAvatarFileList] = useState<UploadFile[]>([]);
  const [removeExistingAvatar, setRemoveExistingAvatar] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [form] = Form.useForm();

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<AdminTestimonial | null>(null);
  const [rejectNote, setRejectNote] = useState<string>('');
  const [rejectSubmitting, setRejectSubmitting] = useState<boolean>(false);

  // Live Website Preview Modal
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);

  useEffect(() => {
    setCentreFilter(selectedCentreId ?? 'ALL');
  }, [selectedCentreId]);

  const fetchTestimonials = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (centreFilter !== 'ALL') params.centreId = centreFilter;
      if (featuredOnly) params.featured = 'true';
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await apiClient.get('/admin/testimonials', { params });
      const body = res.data?.body || res.data || {};
      setItems(Array.isArray(body.items) ? body.items : []);
      setSummary(body.summary || EMPTY_SUMMARY);
    } catch {
      message.error('Failed to load parent testimonials.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, centreFilter, featuredOnly, searchQuery]);

  useEffect(() => {
    fetchTestimonials();
  }, [fetchTestimonials]);

  const canReorder =
    statusFilter === 'ALL' &&
    centreFilter === 'ALL' &&
    !featuredOnly &&
    searchQuery.trim() === '' &&
    items.length > 1;

  const liveTestimonials = useMemo(
    () => items.filter((t) => t.isPubliclyVisible),
    [items]
  );

  // Populate form values AFTER the modal has mounted the Form instance
  useEffect(() => {
    if (!editorOpen) return;
    setSubmitError(null);
    if (editingItem) {
      form.setFieldsValue({
        authorName: editingItem.authorName,
        authorRole: editingItem.authorRole || '',
        authorAvatarUrl: editingItem.authorAvatarUrl || '',
        centreId: editingItem.centreId ?? undefined,
        playerCategory: editingItem.playerCategory ?? undefined,
        rating: editingItem.rating || 5,
        headline: editingItem.headline || '',
        content: editingItem.content,
        status: editingItem.status,
        isActive: editingItem.isActive,
        isFeatured: editingItem.isFeatured,
        isVerifiedParent: editingItem.isVerifiedParent,
        moderationNote: editingItem.moderationNote || '',
      });
    } else {
      form.setFieldsValue({
        authorName: '',
        authorRole: '',
        authorAvatarUrl: '',
        headline: '',
        content: '',
        moderationNote: '',
        rating: 5,
        status: 'APPROVED',
        isActive: true,
        isFeatured: false,
        isVerifiedParent: true,
        showFirst: true,
        centreId: centreFilter !== 'ALL' ? centreFilter : undefined,
        playerCategory: undefined,
      });
    }
  }, [editorOpen, editingItem, centreFilter, form]);

  const openCreateModal = () => {
    setEditingItem(null);
    setAvatarFileList([]);
    setRemoveExistingAvatar(false);
    setSubmitError(null);
    setEditorOpen(true);
  };

  const openEditModal = (item: AdminTestimonial) => {
    setEditingItem(item);
    setAvatarFileList([]);
    setRemoveExistingAvatar(false);
    setSubmitError(null);
    setEditorOpen(true);
  };

  const handleSaveEditor = async (values: any) => {
    setSaving(true);
    setSubmitError(null);
    try {
      const uploadFile = avatarFileList[0]?.originFileObj as File | undefined;

      if (uploadFile) {
        const formData = new FormData();
        formData.append('avatar', uploadFile);
        formData.append('authorName', values.authorName?.trim() || '');
        formData.append('authorRole', values.authorRole?.trim() || '');
        if (values.centreId) formData.append('centreId', String(values.centreId));
        else formData.append('centreId', '');
        formData.append('playerCategory', values.playerCategory || '');
        formData.append('rating', String(values.rating || 5));
        formData.append('headline', values.headline?.trim() || '');
        formData.append('content', values.content?.trim() || '');
        formData.append('status', values.status || 'APPROVED');
        formData.append('isActive', String(Boolean(values.isActive)));
        formData.append('isFeatured', String(Boolean(values.isFeatured)));
        formData.append('isVerifiedParent', String(Boolean(values.isVerifiedParent)));
        formData.append('moderationNote', values.moderationNote?.trim() || '');
        if (!editingItem) {
          formData.append('showFirst', String(Boolean(values.showFirst)));
        }

        if (editingItem) {
          await apiClient.put(`/admin/testimonials/${editingItem.id}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } else {
          await apiClient.post('/admin/testimonials', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        }
      } else {
        const payload: Record<string, any> = {
          authorName: values.authorName?.trim(),
          authorRole: values.authorRole?.trim() || null,
          authorAvatarUrl: removeExistingAvatar ? null : values.authorAvatarUrl?.trim() || null,
          removeAvatar: removeExistingAvatar,
          centreId: values.centreId ?? null,
          playerCategory: values.playerCategory || null,
          rating: values.rating || 5,
          headline: values.headline?.trim() || null,
          content: values.content?.trim(),
          status: values.status || 'APPROVED',
          isActive: Boolean(values.isActive),
          isFeatured: Boolean(values.isFeatured),
          isVerifiedParent: Boolean(values.isVerifiedParent),
          moderationNote: values.moderationNote?.trim() || null,
        };
        if (!editingItem) {
          payload.showFirst = Boolean(values.showFirst);
        }

        if (editingItem) {
          await apiClient.put(`/admin/testimonials/${editingItem.id}`, payload);
        } else {
          await apiClient.post('/admin/testimonials', payload);
        }
      }

      message.success(
        editingItem
          ? 'Parent testimonial updated successfully.'
          : 'Parent testimonial created successfully.'
      );
      setEditorOpen(false);
      setEditingItem(null);
      setAvatarFileList([]);
      await fetchTestimonials();
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save testimonial.';
      setSubmitError(errMsg);
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleFinishFailed = (errorInfo: any) => {
    const firstErr = errorInfo?.errorFields?.[0];
    if (firstErr?.name) {
      form.scrollToField(firstErr.name, { behavior: 'smooth', block: 'center' });
    }
    const errMsg = firstErr?.errors?.[0] || 'Please fix the highlighted fields before saving.';
    setSubmitError(errMsg);
    message.warning(errMsg);
  };

  const handleQuickApprove = async (item: AdminTestimonial) => {
    setBusyId(item.id);
    try {
      await apiClient.patch(`/admin/testimonials/${item.id}/moderate`, {
        status: 'APPROVED',
        isActive: true,
      });
      message.success('Testimonial approved and published on the website.');
      await fetchTestimonials();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to approve testimonial.');
    } finally {
      setBusyId(null);
    }
  };

  const openRejectModal = (item: AdminTestimonial) => {
    setRejectTarget(item);
    setRejectNote(item.moderationNote || '');
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setRejectSubmitting(true);
    try {
      await apiClient.patch(`/admin/testimonials/${rejectTarget.id}/moderate`, {
        status: 'REJECTED',
        moderationNote: rejectNote.trim() || null,
      });
      message.success('Testimonial marked as rejected.');
      setRejectTarget(null);
      setRejectNote('');
      await fetchTestimonials();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to reject testimonial.');
    } finally {
      setRejectSubmitting(false);
    }
  };

  const handleToggleFlag = async (
    item: AdminTestimonial,
    flags: { isActive?: boolean; isFeatured?: boolean }
  ) => {
    setBusyId(item.id);
    try {
      await apiClient.patch(`/admin/testimonials/${item.id}/status`, flags);
      if (flags.isActive !== undefined) {
        message.success(
          flags.isActive ? 'Testimonial is visible on website.' : 'Testimonial hidden from website.'
        );
      } else if (flags.isFeatured !== undefined) {
        message.success(
          flags.isFeatured ? 'Marked as Featured story.' : 'Removed from Featured stories.'
        );
      }
      await fetchTestimonials();
    } catch {
      message.error('Failed to update testimonial settings.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;

    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);

    setItems(reordered);
    setReordering(true);
    try {
      const res = await apiClient.put('/admin/testimonials/reorder', {
        orderedIds: reordered.map((t) => t.id),
      });
      const body = res.data?.body;
      if (Array.isArray(body?.items)) {
        setItems(body.items);
      }
      message.success('Testimonial display order saved.');
    } catch {
      message.error('Failed to reorder testimonials.');
      await fetchTestimonials();
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    try {
      await apiClient.delete(`/admin/testimonials/${id}`);
      message.success('Testimonial deleted.');
      await fetchTestimonials();
    } catch {
      message.error('Failed to delete testimonial.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="testimonial-manager-page">
      {/* Header */}
      <div className="tm-header">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            <MessageOutlined style={{ marginRight: 10, color: '#d9232a' }} />
            Parent Testimonials Manager
          </Title>
          <Text type="secondary">
            Review parent portal submissions, curate featured family stories, and control what appears on the
            public website.
          </Text>
        </div>

        <Space wrap>
          <Button icon={<EyeOutlined />} onClick={() => setPreviewOpen(true)}>
            Preview Website
          </Button>
          <Button icon={<ReloadOutlined />} onClick={fetchTestimonials} loading={loading}>
            Refresh
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            Add Testimonial
          </Button>
        </Space>
      </div>

      {/* KPI Strip */}
      <Row gutter={[16, 16]} className="tm-kpi-row">
        <Col xs={12} sm={8} lg={4}>
          <Card className="tm-kpi-card" size="small">
            <Statistic title="Total Stories" value={summary.total} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={5}>
          <Card className="tm-kpi-card" size="small">
            <Statistic
              title="Live on Website"
              value={summary.live}
              valueStyle={{ color: '#16a34a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={5}>
          <Card
            className={`tm-kpi-card ${summary.pending > 0 ? 'has-pending' : ''}`}
            size="small"
            onClick={() => setStatusFilter(summary.pending > 0 ? 'PENDING' : 'ALL')}
            style={{ cursor: 'pointer' }}
          >
            <Statistic
              title="Pending Review"
              value={summary.pending}
              valueStyle={{ color: summary.pending > 0 ? '#d97706' : '#64748b' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={5}>
          <Card className="tm-kpi-card" size="small">
            <Statistic
              title="Featured"
              value={summary.featured}
              prefix={<StarFilled style={{ color: '#f5b82e', fontSize: 18 }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={5}>
          <Card className="tm-kpi-card" size="small">
            <Statistic
              title="Average Rating"
              value={summary.averageRating > 0 ? summary.averageRating.toFixed(1) : '—'}
              suffix={summary.averageRating > 0 ? '/ 5' : undefined}
              valueStyle={{ color: '#0a2240' }}
            />
          </Card>
        </Col>
      </Row>

      {summary.pending > 0 && statusFilter !== 'PENDING' && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16, borderRadius: 10 }}
          title={`You have ${summary.pending} parent ${summary.pending === 1 ? 'testimonial' : 'testimonials'} awaiting moderation review.`}
          action={
            <Button size="small" type="primary" onClick={() => setStatusFilter('PENDING')}>
              Review Pending
            </Button>
          }
        />
      )}

      {/* Filter Bar */}
      <Card className="tm-filter-card" size="small">
        <div className="tm-filter-row">
          <Segmented
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'ALL' | TestimonialStatus)}
            options={[
              { label: `All (${summary.total})`, value: 'ALL' },
              {
                label: (
                  <Space size={6}>
                    <span>Pending</span>
                    {summary.pending > 0 && <Badge count={summary.pending} size="small" />}
                  </Space>
                ),
                value: 'PENDING',
              },
              { label: `Approved (${summary.approved})`, value: 'APPROVED' },
              { label: `Rejected (${summary.rejected})`, value: 'REJECTED' },
            ]}
          />

          <Space wrap className="tm-filter-controls">
            <Select
              value={centreFilter}
              onChange={(val) => setCentreFilter(val)}
              style={{ width: 170 }}
              aria-label="Filter by centre"
            >
              <Option value="ALL">All Centres</Option>
              {centres.map((c) => (
                <Option key={c.id} value={c.id}>
                  {c.name}
                </Option>
              ))}
            </Select>

            <Checkbox
              checked={featuredOnly}
              onChange={(e) => setFeaturedOnly(e.target.checked)}
            >
              Featured only
            </Checkbox>

            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Search parent, quote..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: 220 }}
            />
          </Space>
        </div>
      </Card>

      {/* Testimonials List */}
      <Spin spinning={loading || reordering}>
        {items.length === 0 ? (
          <Card className="tm-card">
            <Empty
              description={
                statusFilter !== 'ALL' || searchQuery.trim()
                  ? 'No testimonials match the active filters.'
                  : 'No parent testimonials yet. Add one manually or wait for parents to submit via the Parent Portal.'
              }
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
                Add First Testimonial
              </Button>
            </Empty>
          </Card>
        ) : (
          <div className="tm-list">
            {items.map((item, idx) => {
              const statusTag = getStatusTag(item);
              const isBusy = busyId === item.id;

              return (
                <Card
                  key={item.id}
                  size="small"
                  className={`tm-item-card ${item.status === 'PENDING' ? 'is-pending' : ''} ${
                    !item.isActive ? 'is-hidden' : ''
                  }`}
                >
                  <div className="tm-item-layout">
                    {/* Order controls */}
                    <div className="tm-order-col">
                      <span className="tm-order-index">#{idx + 1}</span>
                      <Space size={2}>
                        <Tooltip
                          title={
                            canReorder
                              ? 'Move earlier'
                              : 'Clear filters to reorder all testimonials'
                          }
                        >
                          <Button
                            size="small"
                            type="text"
                            icon={<ArrowUpOutlined />}
                            disabled={!canReorder || idx === 0 || reordering}
                            onClick={() => handleMove(idx, -1)}
                          />
                        </Tooltip>
                        <Tooltip
                          title={
                            canReorder
                              ? 'Move later'
                              : 'Clear filters to reorder all testimonials'
                          }
                        >
                          <Button
                            size="small"
                            type="text"
                            icon={<ArrowDownOutlined />}
                            disabled={!canReorder || idx === items.length - 1 || reordering}
                            onClick={() => handleMove(idx, 1)}
                          />
                        </Tooltip>
                      </Space>
                    </div>

                    {/* Content */}
                    <div className="tm-body-col">
                      <div className="tm-meta-top">
                        <Space size={8} wrap align="center">
                          <Avatar
                            src={item.authorAvatarUrl || undefined}
                            icon={<UserOutlined />}
                            size={38}
                            style={{ backgroundColor: '#0a2240' }}
                          />
                          <div>
                            <Space size={6} wrap>
                              <Text strong style={{ fontSize: 15 }}>
                                {item.authorName}
                              </Text>
                              {item.isVerifiedParent && (
                                <Tag
                                  color="green"
                                  icon={<SafetyCertificateFilled />}
                                  style={{ margin: 0, fontSize: 11 }}
                                >
                                  Verified Parent
                                </Tag>
                              )}
                              <Tag color={statusTag.color} style={{ margin: 0 }}>
                                {statusTag.label}
                              </Tag>
                              {item.isFeatured && (
                                <Tag color="gold" icon={<StarFilled />} style={{ margin: 0 }}>
                                  Featured
                                </Tag>
                              )}
                            </Space>
                            <div className="tm-sub-meta">
                              {item.authorRole && <span>{item.authorRole}</span>}
                              {item.centreName && (
                                <span>
                                  <EnvironmentOutlined /> {item.centreName}
                                </span>
                              )}
                              {item.playerCategory && <span>Squad: {item.playerCategory}</span>}
                              <span>
                                {new Date(item.createdAt).toLocaleDateString('en-GB', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </span>
                            </div>
                          </div>
                        </Space>

                        <Rate disabled value={item.rating} style={{ fontSize: 14 }} />
                      </div>

                      {item.headline && (
                        <div className="tm-headline">{item.headline}</div>
                      )}

                      <Paragraph className="tm-quote">&ldquo;{item.content}&rdquo;</Paragraph>

                      {item.moderationNote && (
                        <div className="tm-moderation-note">
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            <strong>Review Note:</strong> {item.moderationNote}
                          </Text>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="tm-actions-col">
                      <Space wrap size={6}>
                        {item.status !== 'APPROVED' && (
                          <Button
                            type="primary"
                            size="small"
                            icon={<CheckCircleOutlined />}
                            loading={isBusy}
                            onClick={() => handleQuickApprove(item)}
                          >
                            Approve
                          </Button>
                        )}
                        {item.status !== 'REJECTED' && (
                          <Button
                            size="small"
                            danger
                            icon={<CloseCircleOutlined />}
                            disabled={isBusy}
                            onClick={() => openRejectModal(item)}
                          >
                            Reject
                          </Button>
                        )}
                      </Space>

                      <Divider style={{ margin: '8px 0' }} />

                      <Space wrap size={8} align="center">
                        <Tooltip
                          title={
                            item.isFeatured
                              ? 'Remove from Featured stories'
                              : 'Mark as Featured story'
                          }
                        >
                          <Button
                            size="small"
                            type={item.isFeatured ? 'default' : 'dashed'}
                            icon={
                              item.isFeatured ? (
                                <StarFilled style={{ color: '#f5b82e' }} />
                              ) : (
                                <StarOutlined />
                              )
                            }
                            loading={isBusy}
                            onClick={() =>
                              handleToggleFlag(item, { isFeatured: !item.isFeatured })
                            }
                          >
                            {item.isFeatured ? 'Featured' : 'Feature'}
                          </Button>
                        </Tooltip>

                        <Tooltip
                          title={
                            item.isActive ? 'Hide from website' : 'Allow on website (when approved)'
                          }
                        >
                          <Switch
                            size="small"
                            checked={item.isActive}
                            loading={isBusy}
                            checkedChildren="Shown"
                            unCheckedChildren="Hidden"
                            onChange={(checked) =>
                              handleToggleFlag(item, { isActive: checked })
                            }
                          />
                        </Tooltip>

                        <Button
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => openEditModal(item)}
                        >
                          Edit
                        </Button>

                        <Popconfirm
                          title="Delete this parent testimonial?"
                          okText="Delete"
                          okType="danger"
                          onConfirm={() => handleDelete(item.id)}
                        >
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            loading={isBusy}
                          />
                        </Popconfirm>
                      </Space>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Spin>

      {/* MODAL: ADD / EDIT TESTIMONIAL */}
      <Modal
        title={editingItem ? 'Edit Parent Testimonial' : 'Add Parent Testimonial'}
        open={editorOpen}
        onCancel={() => {
          setEditorOpen(false);
          setEditingItem(null);
          setAvatarFileList([]);
        }}
        footer={null}
        width={660}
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
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSaveEditor}
          onFinishFailed={handleFinishFailed}
          initialValues={{
            rating: 5,
            status: 'APPROVED',
            isActive: true,
            isFeatured: false,
            isVerifiedParent: true,
            showFirst: true,
          }}
        >
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="authorName"
                label="Parent Display Name"
                rules={[
                  { required: true, message: 'Parent display name is required.' },
                  { min: 2, max: 120, message: 'Must be between 2 and 120 characters.' },
                ]}
              >
                <Input placeholder="e.g. Mr. Babatunde Adewale" maxLength={120} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="authorRole"
                label="Role / Relation (Optional)"
                rules={[{ max: 120, message: 'At most 120 characters.' }]}
              >
                <Input placeholder="e.g. Father of U13 Player" maxLength={120} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item
                name="rating"
                label="Star Rating"
                rules={[{ required: true, message: 'Rating is required.' }]}
              >
                <Rate tooltips={RATING_TOOLTIPS} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="centreId" label="Academy Centre">
                <Select allowClear placeholder="Select centre">
                  {centres.map((c) => (
                    <Option key={c.id} value={c.id}>
                      {c.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="playerCategory" label="Age Category">
                <Select allowClear placeholder="e.g. U13">
                  {DEFAULT_CATEGORIES.map((cat) => (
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
            label="Headline (Optional)"
            rules={[{ max: 160, message: 'At most 160 characters.' }]}
          >
            <Input
              placeholder="e.g. Remarkable discipline and coaching standard"
              maxLength={160}
            />
          </Form.Item>

          <Form.Item
            name="content"
            label="Testimonial Quote"
            rules={[
              { required: true, message: 'Testimonial content is required.' },
              {
                validator: (_, val) => {
                  const len = (val || '').trim().length;
                  if (len < 20) {
                    return Promise.reject(new Error('Must be at least 20 characters.'));
                  }
                  if (len > 1000) {
                    return Promise.reject(new Error('Must be at most 1000 characters.'));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input.TextArea rows={4} showCount maxLength={1000} />
          </Form.Item>

          {/* Optional Parent Photo */}
          <Row gutter={12} align="middle">
            <Col xs={24} sm={10}>
              <Form.Item label="Parent Photo (Optional)">
                <Upload
                  accept="image/*"
                  maxCount={1}
                  fileList={avatarFileList}
                  beforeUpload={(file) => {
                    if (!file.type.startsWith('image/')) {
                      message.error('Please select an image file.');
                      return Upload.LIST_IGNORE;
                    }
                    if (file.size / 1024 / 1024 > 5) {
                      message.error('Photo must be smaller than 5MB.');
                      return Upload.LIST_IGNORE;
                    }
                    setRemoveExistingAvatar(false);
                    return false;
                  }}
                  onChange={({ fileList }) => setAvatarFileList(fileList)}
                >
                  <Button icon={<PictureOutlined />}>Upload Photo</Button>
                </Upload>
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item
                name="authorAvatarUrl"
                label="Or Photo URL (Optional)"
                rules={[
                  {
                    validator: (_, val) => {
                      const trimmed = (val || '').trim();
                      if (!trimmed || /^https?:\/\/.+/i.test(trimmed)) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Must start with http:// or https://'));
                    },
                  },
                ]}
              >
                <Input
                  placeholder="https://..."
                  disabled={avatarFileList.length > 0 || removeExistingAvatar}
                />
              </Form.Item>
              {editingItem?.authorAvatarUrl && avatarFileList.length === 0 && (
                <Checkbox
                  checked={removeExistingAvatar}
                  onChange={(e) => setRemoveExistingAvatar(e.target.checked)}
                  style={{ marginTop: -12, marginBottom: 12 }}
                >
                  Remove existing photo
                </Checkbox>
              )}
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item name="status" label="Moderation Status">
                <Select>
                  <Option value="APPROVED">Approved</Option>
                  <Option value="PENDING">Pending Review</Option>
                  <Option value="REJECTED">Rejected</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8}>
              <Form.Item name="isActive" label="Visibility" valuePropName="checked">
                <Switch checkedChildren="Shown" unCheckedChildren="Hidden" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8}>
              <Form.Item name="isFeatured" label="Featured Story" valuePropName="checked">
                <Switch checkedChildren="Featured" unCheckedChildren="Standard" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="isVerifiedParent" valuePropName="checked">
                <Checkbox>Display &ldquo;Verified Parent&rdquo; badge</Checkbox>
              </Form.Item>
            </Col>
            {!editingItem && (
              <Col xs={24} sm={12}>
                <Form.Item name="showFirst" valuePropName="checked">
                  <Checkbox>Place at the top of the list</Checkbox>
                </Form.Item>
              </Col>
            )}
          </Row>

          <Form.Item name="moderationNote" label="Internal / Revision Note (Optional)">
            <Input.TextArea
              rows={2}
              maxLength={500}
              placeholder="Visible to parent if status is Rejected..."
            />
          </Form.Item>

          <div style={{ textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setEditorOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editingItem ? 'Save Changes' : 'Create Testimonial'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* MODAL: REJECT WITH OPTIONAL NOTE */}
      <Modal
        title="Reject Parent Testimonial"
        open={Boolean(rejectTarget)}
        onCancel={() => {
          setRejectTarget(null);
          setRejectNote('');
        }}
        onOk={handleConfirmReject}
        okText="Confirm Rejection"
        okButtonProps={{ danger: true, loading: rejectSubmitting }}
        destroyOnClose
      >
        {rejectTarget && (
          <div>
            <Paragraph type="secondary">
              Rejecting <strong>{rejectTarget.authorName}&apos;s</strong> testimonial will remove it from the
              public website. You can include a polite note explaining what they may update and resubmit.
            </Paragraph>
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder="Optional feedback note for the parent (e.g., please avoid including full phone numbers)..."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
            />
          </div>
        )}
      </Modal>

      {/* MODAL: LIVE WEBSITE PREVIEW */}
      <Modal
        title="Live Website Testimonials Preview"
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={[
          <Button
            key="open"
            icon={<EyeOutlined />}
            onClick={() => window.open('/#testimonials', '_blank', 'noopener,noreferrer')}
          >
            Open Live Homepage
          </Button>,
          <Button key="close" type="primary" onClick={() => setPreviewOpen(false)}>
            Close
          </Button>,
        ]}
        width="min(920px, 95vw)"
        destroyOnClose
      >
        {liveTestimonials.length > 0 ? (
          <PublicTestimonials testimonialsOverride={liveTestimonials} compact />
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No approved & visible testimonials yet. Approve a submission or add one to preview it here."
          />
        )}
      </Modal>
    </div>
  );
};
