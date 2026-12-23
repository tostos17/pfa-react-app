import React, { useState, useEffect } from 'react';
import { Drawer, Form, Input, Select, InputNumber, DatePicker, Row, Col, Space, Upload, Spin, message, Button, Checkbox, Alert, Divider } from 'antd';
import { SaveOutlined, PlusOutlined } from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import dayjs from 'dayjs';
import { apiClient } from '../../config/axios';
import { extractBackendError } from '../../config/errorExtractor';
import { useCentre } from '../../context/CentreContext';
import { ADJUSTMENT_TYPE_OPTIONS } from '../finance/invoiceAdjustmentApi';

const { Option } = Select;
const { TextArea } = Input;

interface ParentOption {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
}

interface PlayerFormDrawerProps {
  visible: boolean;
  onClose: () => void;
  playerData: any | null;
  onSuccess: () => void;
}

export const PlayerFormDrawer: React.FC<PlayerFormDrawerProps> = ({ visible, onClose, playerData, onSuccess }) => {
  const { centres, selectedCentreId, isCrossCentre } = useCentre();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [loadingParents, setLoadingParents] = useState<boolean>(false);
  const [parents, setParents] = useState<ParentOption[]>([]);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const isHealthy = Form.useWatch('healthy', form);
  const discountedValue = Form.useWatch('discounted', form);
  const initialTuitionMode = Form.useWatch('initialTuitionMode', form);
  const isEditMode = !!playerData;

  useEffect(() => {
    if (visible) {
      const fetchParents = async () => {
        setLoadingParents(true);
        try {
          const response = await apiClient.get('/parents?all=true');
          const apiResponse = response.data;
          const parentList = apiResponse.content || apiResponse.body?.content || apiResponse.body || apiResponse || [];
          setParents(Array.isArray(parentList) ? parentList : []);
        } catch (error) {
          message.error('Failed to load parent directories.');
          setParents([]);
        } finally {
          setLoadingParents(false);
        }
      };

      fetchParents();

      if (playerData) {
        const hasDiscount = Boolean(playerData.discounted) && Number(playerData.percentDiscount || 0) > 0;
        form.setFieldsValue({
          ...playerData,
          centreId: playerData.centreId || undefined,
          dateOfBirth: playerData.dateOfBirth ? dayjs(playerData.dateOfBirth) : null,
          healthy: playerData.healthy === false ? 'FALSE' : 'TRUE',
          discounted: hasDiscount ? 'TRUE' : 'FALSE',
          percentDiscount: hasDiscount ? Number(playerData.percentDiscount) : 0,
          applyToActiveTermInvoice: true,
        });
        if (playerData.photo) {
          setFileList([{ uid: '-1', name: 'current_passport.png', status: 'done', url: playerData.photo }]);
        } else {
          setFileList([]);
        }
      } else {
        form.resetFields();
        form.setFieldsValue({
          ...(selectedCentreId ? { centreId: selectedCentreId } : {}),
          initialTuitionMode: 'NONE',
          initialAdjustmentType: 'LATE_ENROLLMENT',
          initialEffectiveDate: dayjs(),
          initialRoundingIncrement: 500,
        });
        setFileList([]);
      }
    }
  }, [visible, playerData, form]);

  const handleUploadChange: UploadProps['onChange'] = ({ fileList: newFileList }) => {
    setFileList(newFileList);
  };

  const onFinish = async (values: any) => {
    setSubmitting(true);
    try {
      if (isEditMode) {
        // --- EDIT MODE: ORCHESTRATE COMPATIBLE SPRING API CALLS ---
        const username = values.username || 'admin';
        const requests = [];

        // 1. Core Profile Attributes Body (Idempotent Put Wrapper)
        const profilePayload = {
          heightCm: Number(values.heightCm || 0.0),
          weightKg: Number(values.weightKg || 0.0),
          dominantFoot: String(values.dominantFoot || 'RIGHT').toUpperCase(),
          position: values.position ? String(values.position).toUpperCase() : null,
          preferredJerseyNumber: values.preferredJerseyNumber ? Number(values.preferredJerseyNumber) : null,
          biography: values.biography || ''
        };
        requests.push(apiClient.put(`/players/profile/create/${playerData.playerId}?username=${username}`, profilePayload));

        // 2. Separate Dynamic Passport Photo Upload if changed
        if (fileList.length > 0 && fileList[0].originFileObj) {
          const photoFormData = new FormData();
          photoFormData.append('username', username);
          photoFormData.append('passportPhoto', fileList[0].originFileObj);
          
          requests.push(apiClient.put(`/players/${playerData.playerId}/passport?username=${username}`, photoFormData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          }));
        }

        // 3. Transfer Centre if modified by Admin/Director
        if (isCrossCentre && values.centreId && Number(values.centreId) !== Number(playerData.centreId)) {
          requests.push(apiClient.put(`/players/${playerData.id}/centre`, { centreId: Number(values.centreId) }));
        }

        // 4. Update Tuition Discount if modified by Admin/Director
        if (isCrossCentre && playerData.id) {
          const prevDiscounted = Boolean(playerData.discounted) && Number(playerData.percentDiscount || 0) > 0;
          const prevPercent = prevDiscounted ? Number(playerData.percentDiscount || 0) : 0;
          const nextDiscounted = values.discounted === 'TRUE' && Number(values.percentDiscount || 0) > 0;
          const nextPercent = nextDiscounted ? Number(values.percentDiscount || 0) : 0;

          if (nextDiscounted !== prevDiscounted || nextPercent !== prevPercent) {
            requests.push(
              apiClient.put(`/players/${playerData.id}/discount`, {
                discounted: nextDiscounted,
                percentDiscount: nextPercent,
                applyToActiveTermInvoice: values.applyToActiveTermInvoice !== false,
              })
            );
          }
        }

        // Wait for all mutations to resolve cleanly
        await Promise.all(requests);
        message.success('Athlete biometric updates applied successfully.');

      } else {
        // --- CREATE MODE: UNCHANGED ROBUST SINGLE MULTIPART REGISTRATION ---
        const formData = new FormData();
        formData.append('username', values.username);
        if (values.password) formData.append('password', values.password);
        formData.append('firstName', values.firstName);
        formData.append('middleName', values.middleName || '');
        formData.append('lastName', values.lastName);
        if (values.email) formData.append('email', values.email);
        if (values.phone) formData.append('phone', values.phone);
        if (values.dateOfBirth) formData.append('dateOfBirth', values.dateOfBirth.format('YYYY-MM-DD'));
        formData.append('address', values.address);
        formData.append('stateOfOrigin', values.stateOfOrigin);
        formData.append('country', values.country);
        formData.append('healthy', String(values.healthy === 'TRUE'));
        formData.append('healthConcernDescription', values.healthConcernDescription || '');
        if (values.parentId) formData.append('parentId', String(values.parentId));
        if (values.centreId) formData.append('centreId', String(values.centreId));
        if (values.dominantFoot) formData.append('dominantFoot', values.dominantFoot);
        formData.append('heightCm', String(values.heightCm || 0.0));
        formData.append('weightKg', String(values.weightKg || 0.0));
        formData.append('discounted', String(values.discounted === 'TRUE'));
        formData.append('percentDiscount', String(values.percentDiscount || 0.0));

        if (isCrossCentre && values.initialTuitionMode && values.initialTuitionMode !== 'NONE') {
          const initialAdjustmentPayload: Record<string, any> = {
            calculationMode: values.initialTuitionMode,
            type:
              values.initialAdjustmentType ||
              (values.initialTuitionMode === 'FULL_WAIVER'
                ? 'FULL_WAIVER'
                : values.initialTuitionMode === 'PRORATED'
                  ? 'LATE_ENROLLMENT'
                  : 'PARTIAL_WAIVER'),
            reason: String(values.initialAdjustmentReason || '').trim(),
          };

          if (values.initialTuitionMode === 'TARGET_AMOUNT') {
            initialAdjustmentPayload.targetAmount = Number(values.initialTargetAmount);
          } else if (values.initialTuitionMode === 'FIXED_AMOUNT') {
            initialAdjustmentPayload.amount = Number(values.initialFixedAmount);
          } else if (values.initialTuitionMode === 'PERCENTAGE') {
            initialAdjustmentPayload.percent = Number(values.initialPercentOff);
          } else if (values.initialTuitionMode === 'FULL_WAIVER') {
            initialAdjustmentPayload.waiveFull = true;
          } else if (values.initialTuitionMode === 'PRORATED') {
            initialAdjustmentPayload.effectiveDate = values.initialEffectiveDate
              ? values.initialEffectiveDate.format('YYYY-MM-DD')
              : dayjs().format('YYYY-MM-DD');
            initialAdjustmentPayload.roundingIncrement = Number(values.initialRoundingIncrement ?? 500);
          }

          formData.append('initialTuitionAdjustment', JSON.stringify(initialAdjustmentPayload));
        }

        if (fileList.length > 0 && fileList[0].originFileObj) {
          formData.append('passportPhoto', fileList[0].originFileObj);
        }

        const response = await apiClient.post('/auth/register/player', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (response.data && response.data.success) {
          message.success(response.data.message || 'Athlete registered successfully.');
        } else {
          throw new Error(response.data.message || 'Server rejected creation parameters.');
        }
      }

      onSuccess();
      onClose();

    } catch (error: any) {
      const processedError = extractBackendError(error);
      if (processedError.validationErrors) {
        const antdFieldErrors = Object.entries(processedError.validationErrors).map(([field, msg]) => ({
          name: field,
          errors: [msg as string],
        }));
        form.setFields(antdFieldErrors);
        message.error('Validation constraint mismatch found.');
      } else {
        message.error(processedError.message || 'Failed to sync player details.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      title={isEditMode ? "Modify Athlete Metrics & Bio" : "Enroll New Academy Athlete"}
      width={window.innerWidth <= 768 ? '100%' : 580}
      onClose={onClose}
      open={visible}
      destroyOnClose
      styles={{ body: { paddingBottom: 80, overflowY: 'auto' } }} // Injected fix for vertical scrollbar visibility
      extra={
        <Space>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => form.submit()} loading={submitting} icon={<SaveOutlined />}>
            Save Profile
          </Button>
        </Space>
      }
    >
      <Spin spinning={submitting || loadingParents}>
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          requiredMark={false}
          size="large"
          initialValues={{ healthy: 'TRUE', country: 'Nigeria', discounted: 'FALSE' }}
        >
          <Row gutter={16}>
            <Col span={24}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
                <Upload
                  beforeUpload={(file) => {
                    const isLt5M = file.size / 1024 / 1024 < 5;
                    if (!isLt5M) message.error('Image must be smaller than 5MB!');
                    return false;
                  }}
                  listType="picture-card"
                  fileList={fileList}
                  onChange={handleUploadChange}
                  maxCount={1}
                  accept="image/*"
                >
                  {fileList.length >= 1 ? null : (
                    <div>
                      <PlusOutlined />
                      <div style={{ marginTop: 8 }}>Upload Photo</div>
                    </div>
                  )}
                </Upload>
              </div>
            </Col>
          </Row>

          {!isEditMode && (
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item name="username" label="System Username" rules={[{ required: true, message: 'Username is required.' }]}>
                  <Input placeholder="e.g. akin2026" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="password" label="Portal Password (Optional)">
                  <Input.Password placeholder="Leave blank for autogen" />
                </Form.Item>
              </Col>
            </Row>
          )}

          {/* Hide core registration blocks in edit mode to prioritize atomic biometric endpoints */}
          <div style={{ display: isEditMode ? 'none' : 'block' }}>
            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <Form.Item name="firstName" label="First Name" rules={[{ required: !isEditMode, message: 'Required.' }]}>
                  <Input placeholder="First" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item name="middleName" label="Middle Name">
                  <Input placeholder="Middle" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item name="lastName" label="Last Name" rules={[{ required: !isEditMode, message: 'Required.' }]}>
                  <Input placeholder="Last" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item name="email" label="Email Address">
                  <Input placeholder="player@domain.com" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="phone" label="Phone Number">
                  <Input placeholder="Contact mobile" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item name="dateOfBirth" label="Date of Birth" rules={[{ required: !isEditMode, message: 'Required.' }]}>
                  <DatePicker style={{ width: '100%' }} placeholder="Select date" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="parentId" label="Primary Account Guardian" rules={[{ required: !isEditMode, message: 'Guardian linkage required.' }]}>
                  <Select
                    placeholder="Select guardian"
                    showSearch
                    allowClear
                    options={parents.map((parent) => ({
                      value: parent.id,
                      label: `${parent.lastName}, ${parent.firstName} (${parent.phone || ''})`
                    }))}
                    filterOption={(input, option) =>
                      (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                    }
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item name="country" label="Country" rules={[{ required: !isEditMode, message: 'Required.' }]}>
                  <Input placeholder="Country" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="stateOfOrigin" label="State of Origin" rules={[{ required: !isEditMode, message: 'Required.' }]}>
                  <Input placeholder="State" />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="address" label="Residential Home Address" rules={[{ required: !isEditMode, message: 'Required.' }]}>
              <Input placeholder="Street address details..." />
            </Form.Item>
          </div>

          {/* Training Centre selection (create mode for all, edit mode for Admin/Director) */}
          {(!isEditMode || isCrossCentre) && (
            <Form.Item
              name="centreId"
              label="Training Centre"
              rules={[{ required: !isEditMode, message: 'Training centre is required.' }]}
            >
              <Select placeholder="Select training centre" disabled={!isCrossCentre && !isEditMode && Boolean(selectedCentreId)}>
                {centres.map((c) => (
                  <Option key={c.id} value={c.id}>
                    {c.name} (₦{Number(c.defaultTuitionFee).toLocaleString()}/term)
                  </Option>
                ))}
              </Select>
            </Form.Item>
          )}

          {/* Biometrics & Position parameters are active across both layouts */}
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="position" label="Tactical Field Position">
                <Select placeholder="Select Position" allowClear>
                  <Option value="STRIKER">Striker</Option>
                  <Option value="WINGER">Winger</Option>
                  <Option value="MIDFIELDER">Midfielder</Option>
                  <Option value="DEFENDER">Defender</Option>
                  <Option value="GOALKEEPER">Goalkeeper</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="preferredJerseyNumber" label="Preferred Squad Jersey #">
                <InputNumber min={1} max={99} style={{ width: '100%' }} placeholder="e.g. 10" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="dominantFoot" label="Dominant Foot">
                <Select placeholder="Select Foot" allowClear>
                  <Option value="Right">Right Foot</Option>
                  <Option value="Left">Left Foot</Option>
                  <Option value="Ambidextrous">Ambidextrous</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={6}>
              <Form.Item name="heightCm" label="Height (cm)">
                <InputNumber min={0} max={250} style={{ width: '100%' }} placeholder="cm" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={6}>
              <Form.Item name="weightKg" label="Weight (kg)">
                <InputNumber min={0} max={200} style={{ width: '100%' }} placeholder="kg" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="biography" label="Athlete Professional Biography">
            <TextArea rows={4} placeholder="Summarize historical sports achievements, academy notes, etc..." />
          </Form.Item>

          {(!isEditMode || isCrossCentre) && (
            <>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="discounted" label="Standing Tuition Discount (All Future Terms)" rules={[{ required: !isEditMode }]}>
                    <Select>
                      <Option value="TRUE">Yes, Apply Recurring Percentage Discount</Option>
                      <Option value="FALSE">No, Standard Centre Tuition</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  {discountedValue === 'TRUE' && (
                    <Form.Item
                      name="percentDiscount"
                      label="Percent Discount (%)"
                      rules={[
                        { required: true, message: 'Discount percentage is required.' },
                        { type: 'number', min: 0, max: 100, message: 'Must be between 0 and 100.' }
                      ]}
                    >
                      <InputNumber style={{ width: '100%' }} min={0} max={100} placeholder="e.g. 15" suffix="%" />
                    </Form.Item>
                  )}
                </Col>
              </Row>
              {isEditMode && (
                <Form.Item name="applyToActiveTermInvoice" valuePropName="checked" style={{ marginTop: -8 }}>
                  <Checkbox>Also recalculate current active term&apos;s unsettled tuition invoice</Checkbox>
                </Form.Item>
              )}

              {!isEditMode && isCrossCentre && (
                <>
                  <Divider style={{ margin: '8px 0 16px' }}>Current Term Tuition Adjustment (This Term Only)</Divider>
                  <Form.Item
                    name="initialTuitionMode"
                    label="First-Term Fee Override (Optional)"
                    initialValue="NONE"
                  >
                    <Select>
                      <Option value="NONE">Standard Auto-Generated Tuition</Option>
                      <Option value="PRORATED">Late Enrollment — Prorate by Remaining Term Days</Option>
                      <Option value="TARGET_AMOUNT">Set Custom Payable Amount for This Term (₦)</Option>
                      <Option value="FIXED_AMOUNT">Deduct Fixed Amount for This Term (₦)</Option>
                      <Option value="PERCENTAGE">One-Off Percentage Off This Term (%)</Option>
                      <Option value="FULL_WAIVER">Waive Current Term Tuition Completely (WAIVED)</Option>
                    </Select>
                  </Form.Item>

                  {initialTuitionMode && initialTuitionMode !== 'NONE' && (
                    <div style={{ padding: 12, background: '#fafafa', borderRadius: 8, marginBottom: 16, border: '1px solid #f0f0f0' }}>
                      <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 12 }}
                        message="Applies only to the current active term's auto-generated tuition invoice; future terms will bill normally."
                      />
                      <Row gutter={12}>
                        <Col xs={24} sm={12}>
                          <Form.Item
                            name="initialAdjustmentType"
                            label="Adjustment Category"
                            rules={[{ required: true, message: 'Category is required.' }]}
                          >
                            <Select>
                              {ADJUSTMENT_TYPE_OPTIONS.map((opt) => (
                                <Option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>

                        {initialTuitionMode === 'TARGET_AMOUNT' && (
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="initialTargetAmount"
                              label="Payable Amount This Term (₦)"
                              rules={[
                                { required: true, message: 'Target amount is required.' },
                                { type: 'number', min: 0, message: 'Must be 0 or greater.' }
                              ]}
                            >
                              <InputNumber style={{ width: '100%' }} min={0} placeholder="e.g. 20000" />
                            </Form.Item>
                          </Col>
                        )}

                        {initialTuitionMode === 'FIXED_AMOUNT' && (
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="initialFixedAmount"
                              label="Amount to Deduct (₦)"
                              rules={[
                                { required: true, message: 'Deduction amount is required.' },
                                { type: 'number', min: 0.01, message: 'Must be greater than 0.' }
                              ]}
                            >
                              <InputNumber style={{ width: '100%' }} min={0.01} placeholder="e.g. 15000" />
                            </Form.Item>
                          </Col>
                        )}

                        {initialTuitionMode === 'PERCENTAGE' && (
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="initialPercentOff"
                              label="One-Off Percent Off (%)"
                              rules={[
                                { required: true, message: 'Percent is required.' },
                                { type: 'number', min: 0.01, max: 100, message: 'Must be 0.01–100.' }
                              ]}
                            >
                              <InputNumber style={{ width: '100%' }} min={0.01} max={100} placeholder="e.g. 40" suffix="%" />
                            </Form.Item>
                          </Col>
                        )}

                        {initialTuitionMode === 'PRORATED' && (
                          <>
                            <Col xs={24} sm={12}>
                              <Form.Item name="initialEffectiveDate" label="Effective Start Date">
                                <DatePicker style={{ width: '100%' }} allowClear={false} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item name="initialRoundingIncrement" label="Rounding Increment">
                                <Select>
                                  <Option value={500}>Nearest ₦500</Option>
                                  <Option value={1000}>Nearest ₦1,000</Option>
                                  <Option value={100}>Nearest ₦100</Option>
                                  <Option value={0}>Exact</Option>
                                </Select>
                              </Form.Item>
                            </Col>
                          </>
                        )}
                      </Row>

                      <Form.Item
                        name="initialAdjustmentReason"
                        label="Adjustment Reason"
                        rules={[
                          { required: true, message: 'Reason is required for audit trail.' },
                          { min: 3, message: 'Enter at least 3 characters.' }
                        ]}
                        style={{ marginBottom: 0 }}
                      >
                        <Input placeholder="e.g. Late enrollment in week 6 of the term" />
                      </Form.Item>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          <div style={{ display: isEditMode ? 'none' : 'block' }}>
            <Form.Item name="healthy" label="Is Player Fit & Healthy?" rules={[{ required: !isEditMode }]}>
              <Select>
                <Option value="TRUE">Fit & Validated for Activity</Option>
                <Option value="FALSE">Has Medical Limitations / Concerns</Option>
              </Select>
            </Form.Item>

            {isHealthy === 'FALSE' && (
              <Form.Item name="healthConcernDescription" label="Medical Limitations Description" rules={[{ required: true, message: 'Please describe.' }]}>
                <TextArea rows={3} placeholder="Provide target medical details..." />
              </Form.Item>
            )}
          </div>
        </Form>
      </Spin>
    </Drawer>
  );
};