import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card,
  Button,
  Upload,
  Select,
  Input,
  DatePicker,
  Switch,
  Tag,
  Space,
  Typography,
  Row,
  Col,
  Modal,
  Form,
  Popconfirm,
  Empty,
  Spin,
  Checkbox,
  Tooltip,
  Divider,
  message,
} from 'antd';
import type { UploadFile } from 'antd';
import {
  InboxOutlined,
  PlusOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  LinkOutlined,
  CalendarOutlined,
  PictureOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { apiClient } from '../../config/axios';
import { PublicCarousel, type PublicCarouselSlide } from '../home/PublicCarousel';
import './CarouselManager.scss';

const { Title, Text } = Typography;
const { Dragger } = Upload;
const { Option } = Select;

interface CarouselSlideDto extends PublicCarouselSlide {
  isActive: boolean;
  startAt: string | null;
  endAt: string | null;
  scheduleStatus: 'LIVE' | 'SCHEDULED' | 'EXPIRED' | 'HIDDEN';
  createdAt: string;
  updatedAt: string;
}

const PRESET_TAGS = ['Event', 'Holiday', 'Matchday', 'Camp', 'Celebration', 'Announcement'];

const STATUS_BADGE_MAP: Record<CarouselSlideDto['scheduleStatus'], { color: string; label: string }> = {
  LIVE: { color: 'green', label: 'Live on Website' },
  SCHEDULED: { color: 'blue', label: 'Scheduled' },
  EXPIRED: { color: 'orange', label: 'Expired' },
  HIDDEN: { color: 'default', label: 'Hidden' },
};

export const CarouselManager: React.FC = () => {
  const [slides, setSlides] = useState<CarouselSlideDto[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Quick Bulk Upload state
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [uploadTag, setUploadTag] = useState<string | undefined>(undefined);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadSubtitle, setUploadSubtitle] = useState<string>('');
  const [uploadDateRange, setUploadDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [uploadShowFirst, setUploadShowFirst] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);

  // Add by URL Modal state
  const [isUrlModalOpen, setIsUrlModalOpen] = useState<boolean>(false);
  const [urlSubmitting, setUrlSubmitting] = useState<boolean>(false);
  const [urlForm] = Form.useForm();

  // Edit Slide Modal state
  const [editingSlide, setEditingSlide] = useState<CarouselSlideDto | null>(null);
  const [editReplacementFile, setEditReplacementFile] = useState<UploadFile[]>([]);
  const [editSubmitting, setEditSubmitting] = useState<boolean>(false);
  const [editForm] = Form.useForm();

  // Busy indicator for per-slide actions
  const [reordering, setReordering] = useState<boolean>(false);
  const [busySlideId, setBusySlideId] = useState<number | null>(null);

  const fetchSlides = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admin/carousel');
      const list = res.data?.body ?? res.data ?? [];
      setSlides(Array.isArray(list) ? list : []);
    } catch {
      message.error('Failed to load carousel slides.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSlides();
  }, [fetchSlides]);

  const liveSlides = useMemo(
    () => slides.filter((s) => s.scheduleStatus === 'LIVE'),
    [slides]
  );

  const handleBulkUpload = async () => {
    const rawFiles = uploadFiles.map((f) => f.originFileObj).filter(Boolean) as File[];
    if (rawFiles.length === 0) {
      message.warning('Drop or select at least one image to add to the carousel.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      rawFiles.forEach((file) => formData.append('images', file));
      if (uploadTag) formData.append('tag', uploadTag);
      if (uploadTitle.trim()) formData.append('title', uploadTitle.trim());
      if (uploadSubtitle.trim()) formData.append('subtitle', uploadSubtitle.trim());
      if (uploadDateRange?.[0]) formData.append('startAt', uploadDateRange[0].toISOString());
      if (uploadDateRange?.[1]) formData.append('endAt', uploadDateRange[1].toISOString());
      formData.append('showFirst', String(uploadShowFirst));
      formData.append('isActive', 'true');

      const res = await apiClient.post('/admin/carousel/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      message.success(res.data?.message || 'Slides published to the website carousel!');
      setUploadFiles([]);
      setUploadTitle('');
      setUploadSubtitle('');
      setUploadTag(undefined);
      setUploadDateRange(null);
      await fetchSlides();
    } catch (err: any) {
      message.error(
        err?.response?.data?.message ||
          'Failed to upload images. Please check storage configuration or add via Image URL.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddByUrl = async (values: any) => {
    setUrlSubmitting(true);
    try {
      const payload = {
        imageUrl: values.imageUrl?.trim(),
        title: values.title || null,
        subtitle: values.subtitle || null,
        tag: values.tag || null,
        linkUrl: values.linkUrl || null,
        linkLabel: values.linkLabel || null,
        startAt: values.dateRange?.[0] ? values.dateRange[0].toISOString() : null,
        endAt: values.dateRange?.[1] ? values.dateRange[1].toISOString() : null,
        showFirst: Boolean(values.showFirst),
        isActive: true,
      };
      await apiClient.post('/admin/carousel', payload);
      message.success('Slide added to website carousel!');
      setIsUrlModalOpen(false);
      urlForm.resetFields();
      await fetchSlides();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to add slide.');
    } finally {
      setUrlSubmitting(false);
    }
  };

  const handleToggleActive = async (slide: CarouselSlideDto, nextActive: boolean) => {
    setBusySlideId(slide.id);
    try {
      await apiClient.patch(`/admin/carousel/${slide.id}/status`, { isActive: nextActive });
      message.success(nextActive ? 'Slide is now visible.' : 'Slide hidden from website.');
      await fetchSlides();
    } catch {
      message.error('Failed to update slide visibility.');
    } finally {
      setBusySlideId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;

    const reordered = [...slides];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);

    setSlides(reordered);
    setReordering(true);
    try {
      const res = await apiClient.put('/admin/carousel/reorder', {
        orderedIds: reordered.map((s) => s.id),
      });
      if (Array.isArray(res.data?.body)) {
        setSlides(res.data.body);
      }
      message.success('Carousel order saved.');
    } catch {
      message.error('Failed to reorder slides.');
      await fetchSlides();
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async (slideId: number) => {
    setBusySlideId(slideId);
    try {
      await apiClient.delete(`/admin/carousel/${slideId}`);
      message.success('Slide deleted.');
      await fetchSlides();
    } catch {
      message.error('Failed to delete slide.');
    } finally {
      setBusySlideId(null);
    }
  };

  const openEditModal = (slide: CarouselSlideDto) => {
    setEditingSlide(slide);
    setEditReplacementFile([]);
    editForm.setFieldsValue({
      imageUrl: slide.imageUrl,
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      tag: slide.tag || undefined,
      linkUrl: slide.linkUrl || '',
      linkLabel: slide.linkLabel || '',
      isActive: slide.isActive,
      dateRange:
        slide.startAt || slide.endAt
          ? [slide.startAt ? dayjs(slide.startAt) : null, slide.endAt ? dayjs(slide.endAt) : null]
          : null,
    });
  };

  const handleSaveEdit = async (values: any) => {
    if (!editingSlide) return;
    setEditSubmitting(true);
    try {
      const replacement = editReplacementFile[0]?.originFileObj as File | undefined;
      if (replacement) {
        const formData = new FormData();
        formData.append('image', replacement);
        formData.append('title', values.title || '');
        formData.append('subtitle', values.subtitle || '');
        formData.append('tag', values.tag || '');
        formData.append('linkUrl', values.linkUrl || '');
        formData.append('linkLabel', values.linkLabel || '');
        formData.append('isActive', String(Boolean(values.isActive)));
        formData.append('startAt', values.dateRange?.[0] ? values.dateRange[0].toISOString() : '');
        formData.append('endAt', values.dateRange?.[1] ? values.dateRange[1].toISOString() : '');
        await apiClient.put(`/admin/carousel/${editingSlide.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await apiClient.put(`/admin/carousel/${editingSlide.id}`, {
          imageUrl: values.imageUrl?.trim(),
          title: values.title || null,
          subtitle: values.subtitle || null,
          tag: values.tag || null,
          linkUrl: values.linkUrl || null,
          linkLabel: values.linkLabel || null,
          isActive: Boolean(values.isActive),
          startAt: values.dateRange?.[0] ? values.dateRange[0].toISOString() : null,
          endAt: values.dateRange?.[1] ? values.dateRange[1].toISOString() : null,
        });
      }

      message.success('Slide updated successfully!');
      setEditingSlide(null);
      setEditReplacementFile([]);
      await fetchSlides();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to update slide.');
    } finally {
      setEditSubmitting(false);
    }
  };

  return (
    <div className="carousel-manager-page">
      <div className="cm-header">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            <PictureOutlined style={{ marginRight: 10, color: '#d9232a' }} />
            Website Carousel Manager
          </Title>
          <Text type="secondary">
            Upload event photos, holiday banners, or camp flyers in seconds. Updates appear immediately on the public website.
          </Text>
        </div>
        <Space wrap>
          <Button icon={<LinkOutlined />} onClick={() => setIsUrlModalOpen(true)}>
            Add by Image URL
          </Button>
          <Button icon={<ReloadOutlined />} onClick={fetchSlides} loading={loading}>
            Refresh
          </Button>
          <Button icon={<EyeOutlined />} onClick={() => window.open('/', '_blank', 'noopener,noreferrer')}>
            View Website
          </Button>
        </Space>
      </div>

      {/* Live Preview + Quick Upload side by side */}
      <Row gutter={[20, 20]} className="cm-top-grid">
        <Col xs={24} lg={13}>
          <Card
            className="cm-card"
            title={
              <Space>
                <InboxOutlined style={{ color: '#0a2240' }} />
                <span>Quick Drag &amp; Drop Upload</span>
                <Tag color="blue">Up to 10 photos at once</Tag>
              </Space>
            }
          >
            <Dragger
              multiple
              accept="image/*"
              listType="picture"
              fileList={uploadFiles}
              beforeUpload={(file) => {
                if (!file.type.startsWith('image/')) {
                  message.error(`${file.name} is not an image file.`);
                  return Upload.LIST_IGNORE;
                }
                if (file.size / 1024 / 1024 > 10) {
                  message.error(`${file.name} must be smaller than 10MB.`);
                  return Upload.LIST_IGNORE;
                }
                return false;
              }}
              onChange={({ fileList }) => setUploadFiles(fileList.slice(0, 10))}
              className="cm-dragger"
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">Click or drag event photos &amp; holiday banners here</p>
              <p className="ant-upload-hint">
                JPG, PNG, or WebP (max 10MB each). Landscape 16:9 looks best, and square/portrait flyers also fit cleanly without cropping.
              </p>
            </Dragger>

            <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
              <Col xs={24} sm={12}>
                <Text type="secondary" className="cm-field-label">Tag / Badge (optional)</Text>
                <Select
                  allowClear
                  showSearch
                  placeholder="e.g. Holiday, Event, Camp"
                  value={uploadTag}
                  onChange={setUploadTag}
                  style={{ width: '100%' }}
                >
                  {PRESET_TAGS.map((t) => (
                    <Option key={t} value={t}>{t}</Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} sm={12}>
                <Text type="secondary" className="cm-field-label">Auto Show / Hide Dates (optional)</Text>
                <DatePicker.RangePicker
                  showTime
                  style={{ width: '100%' }}
                  placeholder={['Start (now)', 'Auto-hide']}
                  value={uploadDateRange}
                  onChange={(dates) => setUploadDateRange(dates as any)}
                />
              </Col>
              <Col xs={24} sm={12}>
                <Text type="secondary" className="cm-field-label">Caption Title (optional)</Text>
                <Input
                  placeholder="Leave blank for graphic banners"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  maxLength={180}
                />
              </Col>
              <Col xs={24} sm={12}>
                <Text type="secondary" className="cm-field-label">Short Subtitle (optional)</Text>
                <Input
                  placeholder="Optional short description"
                  value={uploadSubtitle}
                  onChange={(e) => setUploadSubtitle(e.target.value)}
                  maxLength={400}
                />
              </Col>
            </Row>

            <div className="cm-upload-footer">
              <Checkbox checked={uploadShowFirst} onChange={(e) => setUploadShowFirst(e.target.checked)}>
                Place at the beginning of the carousel
              </Checkbox>
              <Button
                type="primary"
                size="large"
                icon={<PlusOutlined />}
                loading={uploading}
                disabled={uploadFiles.length === 0}
                onClick={handleBulkUpload}
              >
                {uploadFiles.length > 1
                  ? `Publish ${uploadFiles.length} Slides`
                  : 'Publish to Carousel'}
              </Button>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card
            className="cm-card"
            title={
              <Space>
                <EyeOutlined style={{ color: '#16a34a' }} />
                <span>Live Website Preview</span>
                <Tag color="green">{liveSlides.length} active</Tag>
              </Space>
            }
          >
            {liveSlides.length > 0 ? (
              <PublicCarousel slidesOverride={liveSlides} compact />
            ) : (
              <div className="cm-preview-empty">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No active slides yet. Upload photos or add an image URL to see the live carousel preview."
                />
              </div>
            )}
            <Text type="secondary" style={{ display: 'block', marginTop: 10, fontSize: 12 }}>
              Slides rotate automatically every 5.5 seconds on the public homepage. If all slides are hidden, the carousel section stays hidden automatically.
            </Text>
          </Card>
        </Col>
      </Row>

      <Divider />

      {/* Slides List */}
      <div className="cm-list-header">
        <Title level={4} style={{ margin: 0 }}>
          All Carousel Slides ({slides.length})
        </Title>
        <Text type="secondary" style={{ fontSize: 13 }}>
          Use the up/down arrows to reorder, toggle the switch to show or hide seasonal banners, and click Edit to tweak captions or expiry dates.
        </Text>
      </div>

      <Spin spinning={loading || reordering}>
        {slides.length === 0 ? (
          <Card className="cm-card">
            <Empty description="No carousel slides uploaded yet." />
          </Card>
        ) : (
          <div className="cm-slides-list">
            {slides.map((slide, idx) => {
              const badge = STATUS_BADGE_MAP[slide.scheduleStatus];
              const isBusy = busySlideId === slide.id;
              return (
                <Card key={slide.id} className={`cm-slide-item ${!slide.isActive ? 'is-hidden' : ''}`} size="small">
                  <div className="cm-slide-row">
                    <div className="cm-order-controls">
                      <span className="cm-order-num">#{idx + 1}</span>
                      <Space size={2}>
                        <Tooltip title="Move earlier">
                          <Button
                            size="small"
                            type="text"
                            icon={<ArrowUpOutlined />}
                            disabled={idx === 0 || reordering}
                            onClick={() => handleMove(idx, -1)}
                          />
                        </Tooltip>
                        <Tooltip title="Move later">
                          <Button
                            size="small"
                            type="text"
                            icon={<ArrowDownOutlined />}
                            disabled={idx === slides.length - 1 || reordering}
                            onClick={() => handleMove(idx, 1)}
                          />
                        </Tooltip>
                      </Space>
                    </div>

                    <div className="cm-thumb-wrap">
                      <img src={slide.imageUrl} alt={slide.title || 'Carousel slide'} />
                    </div>

                    <div className="cm-slide-info">
                      <Space size={6} wrap>
                        <Tag color={badge.color} style={{ margin: 0 }}>{badge.label}</Tag>
                        {slide.tag && <Tag color="geekblue" style={{ margin: 0 }}>{slide.tag}</Tag>}
                      </Space>
                      <div className="cm-slide-title">
                        {slide.title || <Text type="secondary" italic>Image-only slide (no caption)</Text>}
                      </div>
                      {slide.subtitle && (
                        <Text type="secondary" className="cm-slide-subtitle">{slide.subtitle}</Text>
                      )}
                      {(slide.startAt || slide.endAt || slide.linkUrl) && (
                        <div className="cm-slide-meta">
                          {(slide.startAt || slide.endAt) && (
                            <span>
                              <CalendarOutlined />{' '}
                              {slide.startAt ? dayjs(slide.startAt).format('MMM D, HH:mm') : 'Now'} →{' '}
                              {slide.endAt ? dayjs(slide.endAt).format('MMM D, HH:mm') : 'No expiry'}
                            </span>
                          )}
                          {slide.linkUrl && (
                            <span>
                              <LinkOutlined /> {slide.linkLabel || slide.linkUrl}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="cm-slide-actions">
                      <Tooltip title={slide.isActive ? 'Hide from website' : 'Show on website'}>
                        <Switch
                          checked={slide.isActive}
                          loading={isBusy}
                          checkedChildren="Shown"
                          unCheckedChildren="Hidden"
                          onChange={(checked) => handleToggleActive(slide, checked)}
                        />
                      </Tooltip>
                      <Button icon={<EditOutlined />} size="small" onClick={() => openEditModal(slide)}>
                        Edit
                      </Button>
                      <Popconfirm
                        title="Delete this carousel slide?"
                        okText="Delete"
                        okType="danger"
                        onConfirm={() => handleDelete(slide.id)}
                      >
                        <Button icon={<DeleteOutlined />} size="small" danger loading={isBusy} />
                      </Popconfirm>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Spin>

      {/* MODAL: ADD BY IMAGE URL */}
      <Modal
        title="Add Carousel Slide by Image URL"
        open={isUrlModalOpen}
        onCancel={() => setIsUrlModalOpen(false)}
        footer={null}
        width={560}
        destroyOnClose
      >
        <Form form={urlForm} layout="vertical" onFinish={handleAddByUrl} initialValues={{ showFirst: true }}>
          <Form.Item
            name="imageUrl"
            label="Image URL"
            rules={[
              { required: true, message: 'Please enter an image URL.' },
              {
                pattern: /^https?:\/\/.+/i,
                message: 'Must start with http:// or https://',
              },
            ]}
          >
            <Input placeholder="https://example.com/holiday-banner.jpg" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="tag" label="Tag / Badge (Optional)">
                <Select allowClear placeholder="Select tag">
                  {PRESET_TAGS.map((t) => (
                    <Option key={t} value={t}>{t}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="title" label="Caption Title (Optional)">
                <Input placeholder="e.g. Happy Holidays!" maxLength={180} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="subtitle" label="Subtitle (Optional)">
            <Input.TextArea rows={2} placeholder="Short caption shown over the bottom of the image..." maxLength={400} />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="linkLabel" label="Button Label (Optional)">
                <Input placeholder="e.g. Register Now" maxLength={80} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="linkUrl" label="Button Link (Optional)">
                <Input placeholder="#enroll or https://..." maxLength={512} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="dateRange" label="Auto Show / Hide Window (Optional)">
            <DatePicker.RangePicker showTime style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="showFirst" valuePropName="checked">
            <Checkbox>Place at the beginning of the carousel</Checkbox>
          </Form.Item>

          <div style={{ textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setIsUrlModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={urlSubmitting}>
                Add Slide
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* MODAL: EDIT SLIDE */}
      <Modal
        title="Edit Carousel Slide"
        open={Boolean(editingSlide)}
        onCancel={() => {
          setEditingSlide(null);
          setEditReplacementFile([]);
        }}
        footer={null}
        width={600}
        destroyOnClose
      >
        {editingSlide && (
          <Form form={editForm} layout="vertical" onFinish={handleSaveEdit}>
            <div className="cm-edit-preview">
              <img src={editingSlide.imageUrl} alt="Current slide" />
            </div>

            <Form.Item label="Replace Image File (Optional)">
              <Upload
                accept="image/*"
                maxCount={1}
                fileList={editReplacementFile}
                beforeUpload={(file) => {
                  if (!file.type.startsWith('image/')) {
                    message.error('Please select an image file.');
                    return Upload.LIST_IGNORE;
                  }
                  return false;
                }}
                onChange={({ fileList }) => setEditReplacementFile(fileList)}
              >
                <Button icon={<PictureOutlined />}>Upload Replacement Image</Button>
              </Upload>
            </Form.Item>

            <Form.Item
              name="imageUrl"
              label="Or Image URL"
              rules={[{ pattern: /^https?:\/\/.+/i, message: 'Must start with http:// or https://' }]}
            >
              <Input disabled={editReplacementFile.length > 0} />
            </Form.Item>

            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item name="tag" label="Tag / Badge (Optional)">
                  <Select allowClear placeholder="Select tag">
                    {PRESET_TAGS.map((t) => (
                      <Option key={t} value={t}>{t}</Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="title" label="Caption Title (Optional)">
                  <Input maxLength={180} />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="subtitle" label="Subtitle (Optional)">
              <Input.TextArea rows={2} maxLength={400} />
            </Form.Item>

            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item name="linkLabel" label="Button Label (Optional)">
                  <Input placeholder="e.g. Learn More" maxLength={80} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="linkUrl" label="Button Link (Optional)">
                  <Input placeholder="#enroll or https://..." maxLength={512} />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="dateRange" label="Auto Show / Hide Window (Optional)">
              <DatePicker.RangePicker showTime style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item name="isActive" label="Visibility" valuePropName="checked">
              <Switch checkedChildren="Visible on Website" unCheckedChildren="Hidden" />
            </Form.Item>

            <div style={{ textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setEditingSlide(null)}>Cancel</Button>
                <Button type="primary" htmlType="submit" loading={editSubmitting}>
                  Save Changes
                </Button>
              </Space>
            </div>
          </Form>
        )}
      </Modal>
    </div>
  );
};
