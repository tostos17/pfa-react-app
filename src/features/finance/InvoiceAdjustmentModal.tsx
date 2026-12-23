import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Tabs,
  Form,
  Select,
  InputNumber,
  Input,
  DatePicker,
  Button,
  Space,
  Alert,
  Tag,
  Typography,
  Row,
  Col,
  Card,
  Table,
  Spin,
  Radio,
  Divider,
  Popconfirm,
  Empty,
  message,
} from 'antd';
import {
  PercentageOutlined,
  CalendarOutlined,
  RollbackOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import {
  ADJUSTMENT_TYPE_LABELS,
  ADJUSTMENT_TYPE_OPTIONS,
  applyInvoiceAdjustment,
  fetchInvoiceAdjustments,
  fetchInvoiceProrationPreview,
  reverseInvoiceAdjustment,
} from './invoiceAdjustmentApi';
import type {
  ApplyInvoiceAdjustmentPayload,
  InvoiceAdjustmentCalculationMode,
  InvoiceAdjustmentRecord,
  ProrationPreviewResponse,
} from './invoiceAdjustmentApi';
import { extractBackendError } from '../../config/errorExtractor';

const { Text } = Typography;
const { Option } = Select;

export interface AdjustableInvoiceSummary {
  invoiceId: number;
  playerName: string;
  termDisplayName: string;
  category: string;
  grossAmount?: number;
  discountPercent?: number;
  discountAmount?: number;
  adjustmentAmount?: number;
  totalAmount: number;
  amountDue: number;
  status: string;
}

interface InvoiceAdjustmentModalProps {
  open: boolean;
  invoice: AdjustableInvoiceSummary | null;
  onClose: () => void;
  onUpdated: () => void;
}

type ActiveCalculationMode = Exclude<InvoiceAdjustmentCalculationMode, 'REVERSAL'>;

const formatNaira = (val: number | undefined | null) =>
  `₦${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getStatusTagColor = (status: string) => {
  const upper = String(status || '').toUpperCase();
  if (upper === 'WAIVED') return 'purple';
  if (upper === 'SETTLED') return 'green';
  if (upper === 'PARTIALLY_PAID') return 'orange';
  return 'red';
};

export const InvoiceAdjustmentModal: React.FC<InvoiceAdjustmentModalProps> = ({
  open,
  invoice,
  onClose,
  onUpdated,
}) => {
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState<string>('apply');
  const [currentInvoice, setCurrentInvoice] = useState<AdjustableInvoiceSummary | null>(invoice);

  const [mode, setMode] = useState<ActiveCalculationMode>('PRORATED');
  const [effectiveDate, setEffectiveDate] = useState<Dayjs>(dayjs());
  const [roundingIncrement, setRoundingIncrement] = useState<number>(500);
  const [prorationPreview, setProrationPreview] = useState<ProrationPreviewResponse | null>(null);
  const [loadingProration, setLoadingProration] = useState<boolean>(false);
  const [prorationError, setProrationError] = useState<string | null>(null);

  const [adjustments, setAdjustments] = useState<InvoiceAdjustmentRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [reversingId, setReversingId] = useState<number | null>(null);
  const [reverseReason, setReverseReason] = useState<string>('');
  const [submittingReverse, setSubmittingReverse] = useState<boolean>(false);

  const watchedTargetAmount = Form.useWatch('targetAmount', form);
  const watchedFixedAmount = Form.useWatch('amount', form);
  const watchedPercent = Form.useWatch('percent', form);

  useEffect(() => {
    setCurrentInvoice(invoice);
  }, [invoice]);

  const grossAmount = Number(currentInvoice?.grossAmount ?? currentInvoice?.totalAmount ?? 0);
  const discountAmount = Number(currentInvoice?.discountAmount ?? 0);
  const adjustmentAmount = Number(currentInvoice?.adjustmentAmount ?? 0);
  const totalAmount = Number(currentInvoice?.totalAmount ?? 0);
  const amountDue = Number(currentInvoice?.amountDue ?? 0);
  const alreadyPaid = Math.max(0, Math.round((totalAmount - amountDue) * 100) / 100);
  const canAdjust = Boolean(
    currentInvoice &&
      String(currentInvoice.status).toUpperCase() !== 'WAIVED' &&
      amountDue > 0
  );

  const loadAdjustments = async (invoiceId: number) => {
    setLoadingHistory(true);
    try {
      const records = await fetchInvoiceAdjustments(invoiceId);
      setAdjustments(records);
    } catch {
      setAdjustments([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadProrationPreview = async (
    invoiceId: number,
    dateValue: Dayjs,
    rounding: number
  ) => {
    setLoadingProration(true);
    setProrationError(null);
    try {
      const preview = await fetchInvoiceProrationPreview(invoiceId, {
        effectiveDate: dateValue.format('YYYY-MM-DD'),
        roundingIncrement: rounding,
      });
      setProrationPreview(preview);
    } catch (err: any) {
      const extracted = extractBackendError(err);
      setProrationPreview(null);
      setProrationError(extracted.message || 'Unable to compute proration preview.');
    } finally {
      setLoadingProration(false);
    }
  };

  useEffect(() => {
    if (!open || !invoice) return;

    const initialCanAdjust =
      String(invoice.status).toUpperCase() !== 'WAIVED' && Number(invoice.amountDue) > 0;
    const defaultMode: ActiveCalculationMode =
      String(invoice.category || '').toUpperCase() === 'TUITION' ? 'PRORATED' : 'TARGET_AMOUNT';

    setActiveTab(initialCanAdjust ? 'apply' : 'history');
    setMode(defaultMode);
    setEffectiveDate(dayjs());
    setRoundingIncrement(500);
    setProrationPreview(null);
    setProrationError(null);
    setReversingId(null);
    setReverseReason('');
    form.resetFields();
    form.setFieldsValue({
      type: defaultMode === 'PRORATED' ? 'LATE_ENROLLMENT' : 'PARTIAL_WAIVER',
      reason: '',
    });

    void loadAdjustments(invoice.invoiceId);
  }, [open, invoice, form]);

  useEffect(() => {
    if (!open || !currentInvoice || !canAdjust || mode !== 'PRORATED') return;
    void loadProrationPreview(currentInvoice.invoiceId, effectiveDate, roundingIncrement);
  }, [open, currentInvoice?.invoiceId, canAdjust, mode, effectiveDate, roundingIncrement]);

  const handleModeChange = (nextMode: ActiveCalculationMode) => {
    setMode(nextMode);
    if (nextMode === 'PRORATED') {
      form.setFieldValue('type', 'LATE_ENROLLMENT');
    } else if (nextMode === 'FULL_WAIVER') {
      form.setFieldValue('type', 'FULL_WAIVER');
    } else if (form.getFieldValue('type') === 'FULL_WAIVER') {
      form.setFieldValue('type', 'PARTIAL_WAIVER');
    }
  };

  const liveProjection = useMemo(() => {
    if (!currentInvoice || !canAdjust) return null;

    let deduction = 0;
    if (mode === 'PRORATED') {
      if (!prorationPreview) return null;
      deduction = prorationPreview.suggestedAdjustmentAmount;
    } else if (mode === 'FULL_WAIVER') {
      deduction = amountDue;
    } else if (mode === 'TARGET_AMOUNT') {
      if (watchedTargetAmount === undefined || watchedTargetAmount === null) return null;
      deduction = Math.round((totalAmount - Number(watchedTargetAmount)) * 100) / 100;
    } else if (mode === 'FIXED_AMOUNT') {
      if (!watchedFixedAmount || Number(watchedFixedAmount) <= 0) return null;
      deduction = Math.round(Number(watchedFixedAmount) * 100) / 100;
    } else if (mode === 'PERCENTAGE') {
      if (!watchedPercent || Number(watchedPercent) <= 0) return null;
      deduction = Math.round(totalAmount * (Number(watchedPercent) / 100) * 100) / 100;
    }

    if (deduction <= 0) return null;

    const exceedsBalance = deduction > amountDue;
    const nextTotal = Math.max(0, Math.round((totalAmount - deduction) * 100) / 100);
    const nextDue = Math.max(0, Math.round((nextTotal - alreadyPaid) * 100) / 100);
    const nextStatus =
      nextTotal <= 0 && alreadyPaid <= 0
        ? 'WAIVED'
        : nextDue <= 0
          ? 'SETTLED'
          : alreadyPaid > 0
            ? 'PARTIALLY_PAID'
            : 'UNSETTLED';

    return {
      deduction,
      nextTotal,
      nextDue,
      nextStatus,
      exceedsBalance,
    };
  }, [
    currentInvoice,
    canAdjust,
    mode,
    prorationPreview,
    amountDue,
    totalAmount,
    alreadyPaid,
    watchedTargetAmount,
    watchedFixedAmount,
    watchedPercent,
  ]);

  const handleApplyAdjustment = async (values: any) => {
    if (!currentInvoice) return;
    setSubmitting(true);
    try {
      const payload: ApplyInvoiceAdjustmentPayload = {
        type: values.type,
        calculationMode: mode,
        reason: String(values.reason || '').trim(),
      };

      if (mode === 'FIXED_AMOUNT') {
        payload.amount = Number(values.amount);
      } else if (mode === 'TARGET_AMOUNT') {
        payload.targetAmount = Number(values.targetAmount);
      } else if (mode === 'PERCENTAGE') {
        payload.percent = Number(values.percent);
      } else if (mode === 'FULL_WAIVER') {
        payload.waiveFull = true;
      } else if (mode === 'PRORATED') {
        payload.effectiveDate = effectiveDate.format('YYYY-MM-DD');
        payload.roundingIncrement = roundingIncrement;
      }

      const result = await applyInvoiceAdjustment(currentInvoice.invoiceId, payload);
      message.success(
        result.invoice?.status === 'WAIVED'
          ? 'Invoice has been fully waived.'
          : 'Invoice adjustment applied successfully.'
      );

      if (result.invoice) {
        setCurrentInvoice((prev) =>
          prev
            ? {
                ...prev,
                grossAmount: result.invoice.grossAmount,
                discountPercent: result.invoice.discountPercent,
                discountAmount: result.invoice.discountAmount,
                adjustmentAmount: result.invoice.adjustmentAmount,
                totalAmount: result.invoice.totalAmount,
                amountDue: result.invoice.amountDue,
                status: result.invoice.status,
              }
            : prev
        );
      }

      form.resetFields(['amount', 'targetAmount', 'percent', 'reason']);
      await loadAdjustments(currentInvoice.invoiceId);
      onUpdated();

      if (result.invoice?.status === 'WAIVED' || Number(result.invoice?.amountDue) <= 0) {
        setActiveTab('history');
      }
    } catch (err: any) {
      const extracted = extractBackendError(err);
      message.error(extracted.message || 'Failed to apply invoice adjustment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (adjustmentId: number) => {
    if (!currentInvoice) return;
    const trimmed = reverseReason.trim();
    if (trimmed.length < 3) {
      message.warning('Please enter a brief reason (at least 3 characters) for reversing this adjustment.');
      return;
    }

    setSubmittingReverse(true);
    try {
      const result = await reverseInvoiceAdjustment(currentInvoice.invoiceId, adjustmentId, trimmed);
      message.success('Adjustment reversed and invoice balance restored.');
      setReversingId(null);
      setReverseReason('');

      if (result.invoice) {
        setCurrentInvoice((prev) =>
          prev
            ? {
                ...prev,
                grossAmount: result.invoice.grossAmount,
                discountPercent: result.invoice.discountPercent,
                discountAmount: result.invoice.discountAmount,
                adjustmentAmount: result.invoice.adjustmentAmount,
                totalAmount: result.invoice.totalAmount,
                amountDue: result.invoice.amountDue,
                status: result.invoice.status,
              }
            : prev
        );
      }

      await loadAdjustments(currentInvoice.invoiceId);
      onUpdated();
    } catch (err: any) {
      const extracted = extractBackendError(err);
      message.error(extracted.message || 'Failed to reverse adjustment.');
    } finally {
      setSubmittingReverse(false);
    }
  };

  const historyColumns: ColumnsType<InvoiceAdjustmentRecord> = [
    {
      title: 'Date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 145,
      render: (date: string) =>
        date ? new Date(date).toLocaleString('en-GB', { hour12: false }).replace(',', '') : '—',
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 150,
      render: (type: InvoiceAdjustmentRecord['type'], rec) => (
        <Space direction="vertical" size={2}>
          <Tag color={type === 'REVERSAL' ? 'orange' : type === 'FULL_WAIVER' ? 'purple' : 'blue'}>
            {ADJUSTMENT_TYPE_LABELS[type] || type}
          </Tag>
          {rec.reversed && (
            <Tag color="default" style={{ fontSize: 11 }}>
              Reversed
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      width: 125,
      render: (amt: number) => {
        const isReversal = amt < 0;
        return (
          <Text strong style={{ color: isReversal ? '#d46b08' : '#722ed1' }}>
            {isReversal ? `+${formatNaira(Math.abs(amt))}` : `-${formatNaira(amt)}`}
          </Text>
        );
      },
    },
    {
      title: 'Reason & Officer',
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string, rec) => (
        <div>
          <div>{reason}</div>
          <Text type="secondary" style={{ fontSize: 11 }}>
            By: {rec.appliedByUsername || 'Staff'} • Mode: {rec.calculationMode}
          </Text>
        </div>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      align: 'center',
      width: 100,
      render: (_, rec) => {
        if (rec.type === 'REVERSAL' || rec.amount <= 0 || rec.reversed) {
          return <Text type="secondary">—</Text>;
        }
        return (
          <Button
            size="small"
            danger
            type="link"
            icon={<RollbackOutlined />}
            onClick={() => {
              setReversingId(rec.id);
              setReverseReason('');
            }}
          >
            Reverse
          </Button>
        );
      },
    },
  ];

  return (
    <Modal
      title={
        currentInvoice ? (
          <Space wrap>
            <span>
              Tuition Adjustment &amp; Waiver — Invoice #{currentInvoice.invoiceId}
            </span>
            <Tag color={getStatusTagColor(currentInvoice.status)} style={{ fontWeight: 600 }}>
              {currentInvoice.status}
            </Tag>
          </Space>
        ) : (
          'Invoice Adjustment'
        )
      }
      open={open}
      onCancel={() => {
        if (!submitting && !submittingReverse) onClose();
      }}
      footer={[
        <Button key="close" onClick={onClose} disabled={submitting || submittingReverse}>
          Close
        </Button>,
      ]}
      width={780}
      destroyOnClose
    >
      {currentInvoice && (
        <>
          <Card
            size="small"
            style={{ marginBottom: 16, background: '#fafafa', borderRadius: 8 }}
          >
            <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <Text strong style={{ fontSize: 15 }}>
                {currentInvoice.playerName}
              </Text>
              <Space size={6}>
                <Tag color="blue">{currentInvoice.category}</Tag>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {currentInvoice.termDisplayName}
                </Text>
              </Space>
            </div>
            <Row gutter={[12, 8]}>
              <Col xs={12} sm={4}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Gross Fee</Text>
                <Text strong>{formatNaira(grossAmount)}</Text>
              </Col>
              <Col xs={12} sm={5}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Standing Discount</Text>
                <Text style={{ color: discountAmount > 0 ? '#389e0d' : undefined }}>
                  {discountAmount > 0 ? `-${formatNaira(discountAmount)}` : '—'}
                </Text>
              </Col>
              <Col xs={12} sm={5}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Term Adjustments</Text>
                <Text style={{ color: adjustmentAmount > 0 ? '#722ed1' : undefined }}>
                  {adjustmentAmount > 0 ? `-${formatNaira(adjustmentAmount)}` : '—'}
                </Text>
              </Col>
              <Col xs={12} sm={5}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Net Payable / Paid</Text>
                <Text strong>{formatNaira(totalAmount)}</Text>
                {alreadyPaid > 0 && (
                  <div style={{ fontSize: 11, color: '#389e0d' }}>Paid: {formatNaira(alreadyPaid)}</div>
                )}
              </Col>
              <Col xs={24} sm={5}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Balance Due</Text>
                <Tag color={currentInvoice.status === 'WAIVED' ? 'purple' : amountDue > 0 ? 'red' : 'green'} style={{ fontWeight: 700, margin: 0 }}>
                  {currentInvoice.status === 'WAIVED' ? 'WAIVED (₦0.00)' : formatNaira(amountDue)}
                </Tag>
              </Col>
            </Row>
          </Card>

          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'apply',
                label: (
                  <span>
                    <PercentageOutlined /> Apply Adjustment / Waiver
                  </span>
                ),
                children: !canAdjust ? (
                  <Alert
                    type="info"
                    showIcon
                    message={
                      String(currentInvoice.status).toUpperCase() === 'WAIVED'
                        ? 'This invoice is already fully waived.'
                        : 'This invoice has no remaining unpaid balance to adjust.'
                    }
                    description="To undo a prior waiver or reduction, switch to the Adjustment History tab and reverse the entry."
                  />
                ) : (
                  <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleApplyAdjustment}
                  >
                    <Alert
                      type="info"
                      showIcon
                      style={{ marginBottom: 16 }}
                      message="Scoped to this invoice only — the player's standing account discount for future terms will not be changed."
                    />

                    <Form.Item label="Adjustment Method" style={{ marginBottom: 12 }}>
                      <Radio.Group
                        value={mode}
                        onChange={(e) => handleModeChange(e.target.value)}
                        buttonStyle="solid"
                        style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
                      >
                        <Radio.Button value="PRORATED">
                          <CalendarOutlined /> Late Enrollment (Prorate)
                        </Radio.Button>
                        <Radio.Button value="TARGET_AMOUNT">Set Payable Fee</Radio.Button>
                        <Radio.Button value="FIXED_AMOUNT">Fixed Deduction</Radio.Button>
                        <Radio.Button value="PERCENTAGE">Percentage Off</Radio.Button>
                        <Radio.Button value="FULL_WAIVER">Full Waiver</Radio.Button>
                      </Radio.Group>
                    </Form.Item>

                    {mode === 'PRORATED' && (
                      <Card
                        size="small"
                        style={{ marginBottom: 16, background: '#f6ffed', borderColor: '#b7eb8f' }}
                      >
                        <Row gutter={12} align="middle">
                          <Col xs={24} sm={12}>
                            <Form.Item label="Effective Enrollment / Start Date" style={{ marginBottom: 8 }}>
                              <DatePicker
                                style={{ width: '100%' }}
                                value={effectiveDate}
                                onChange={(d) => {
                                  if (d) setEffectiveDate(d);
                                }}
                                allowClear={false}
                              />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12}>
                            <Form.Item label="Fee Rounding Increment" style={{ marginBottom: 8 }}>
                              <Select
                                value={roundingIncrement}
                                onChange={(val) => setRoundingIncrement(Number(val))}
                              >
                                <Option value={500}>Nearest ₦500 (Recommended)</Option>
                                <Option value={1000}>Nearest ₦1,000</Option>
                                <Option value={100}>Nearest ₦100</Option>
                                <Option value={0}>Exact (No rounding)</Option>
                              </Select>
                            </Form.Item>
                          </Col>
                        </Row>

                        <Spin spinning={loadingProration}>
                          {prorationError ? (
                            <Alert type="error" showIcon message={prorationError} />
                          ) : prorationPreview ? (
                            <Space direction="vertical" style={{ width: '100%' }} size={8}>
                              {prorationPreview.warning && (
                                <Alert
                                  type="warning"
                                  showIcon
                                  icon={<WarningOutlined />}
                                  message={prorationPreview.warning}
                                />
                              )}
                              <div style={{ fontSize: 13 }}>
                                Term window:{' '}
                                <strong>
                                  {prorationPreview.termStartDate} → {prorationPreview.termEndDate}
                                </strong>{' '}
                                ({prorationPreview.remainingDays} of {prorationPreview.totalDays} days remaining •{' '}
                                {Math.round(prorationPreview.remainingRatio * 100)}%)
                              </div>
                              {prorationPreview.suggestedAdjustmentAmount > 0 ? (
                                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                                  <span>
                                    Suggested deduction:{' '}
                                    <strong style={{ color: '#722ed1' }}>
                                      -{formatNaira(prorationPreview.suggestedAdjustmentAmount)}
                                    </strong>{' '}
                                    → Suggested payable:{' '}
                                    <strong>{formatNaira(prorationPreview.suggestedTargetAmount)}</strong>
                                  </span>
                                  <Button
                                    size="small"
                                    type="link"
                                    style={{ padding: 0 }}
                                    onClick={() => {
                                      setMode('TARGET_AMOUNT');
                                      form.setFieldsValue({
                                        type: 'LATE_ENROLLMENT',
                                        targetAmount: prorationPreview.suggestedTargetAmount,
                                      });
                                    }}
                                  >
                                    Customize amount manually
                                  </Button>
                                </div>
                              ) : (
                                <Alert
                                  type="info"
                                  showIcon
                                  message="No late-enrollment reduction suggested for this date (on or before term start)."
                                />
                              )}
                            </Space>
                          ) : null}
                        </Spin>
                      </Card>
                    )}

                    <Row gutter={16}>
                      <Col xs={24} sm={12}>
                        <Form.Item
                          name="type"
                          label="Adjustment Category"
                          rules={[{ required: true, message: 'Select an adjustment category.' }]}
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

                      <Col xs={24} sm={12}>
                        {mode === 'TARGET_AMOUNT' && (
                          <Form.Item
                            name="targetAmount"
                            label="New Total Payable Amount (₦)"
                            rules={[
                              { required: true, message: 'Enter target payable amount.' },
                              {
                                type: 'number',
                                min: alreadyPaid,
                                max: Math.max(alreadyPaid, totalAmount - 0.01),
                                message: `Must be between ${formatNaira(alreadyPaid)} and ${formatNaira(totalAmount - 0.01)}.`,
                              },
                            ]}
                          >
                            <InputNumber
                              style={{ width: '100%' }}
                              min={alreadyPaid}
                              max={totalAmount}
                              placeholder="e.g. 20000"
                              formatter={(value) => `₦ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                              parser={(value) => (value ? value.replace(/₦\s?|(,*)/g, '') : '') as any}
                            />
                          </Form.Item>
                        )}

                        {mode === 'FIXED_AMOUNT' && (
                          <Form.Item
                            name="amount"
                            label="Amount to Deduct (₦)"
                            rules={[
                              { required: true, message: 'Enter deduction amount.' },
                              {
                                type: 'number',
                                min: 0.01,
                                max: amountDue,
                                message: `Must be between ₦0.01 and ${formatNaira(amountDue)}.`,
                              },
                            ]}
                          >
                            <InputNumber
                              style={{ width: '100%' }}
                              min={0.01}
                              max={amountDue}
                              placeholder="e.g. 15000"
                              formatter={(value) => `₦ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                              parser={(value) => (value ? value.replace(/₦\s?|(,*)/g, '') : '') as any}
                            />
                          </Form.Item>
                        )}

                        {mode === 'PERCENTAGE' && (
                          <Form.Item
                            name="percent"
                            label="One-Off Percentage Reduction (%)"
                            rules={[
                              { required: true, message: 'Enter percentage.' },
                              { type: 'number', min: 0.01, max: 100, message: 'Must be between 0.01 and 100.' },
                            ]}
                          >
                            <InputNumber
                              style={{ width: '100%' }}
                              min={0.01}
                              max={100}
                              placeholder="e.g. 40"
                              suffix="%"
                            />
                          </Form.Item>
                        )}

                        {mode === 'FULL_WAIVER' && (
                          <Alert
                            type="warning"
                            showIcon
                            style={{ marginTop: 28 }}
                            message={
                              alreadyPaid === 0
                                ? `Waives full ${formatNaira(amountDue)} → status becomes WAIVED.`
                                : `Waives remaining ${formatNaira(amountDue)} → status becomes SETTLED.`
                            }
                          />
                        )}
                      </Col>
                    </Row>

                    <Form.Item
                      name="reason"
                      label="Reason / Justification (Audit Trail)"
                      rules={[
                        { required: true, message: 'Please provide a reason for this adjustment.' },
                        { min: 3, message: 'Reason must be at least 3 characters.' },
                      ]}
                    >
                      <Input.TextArea
                        rows={2}
                        placeholder="e.g. Player enrolled in week 6 of the term; fee prorated by Director."
                      />
                    </Form.Item>

                    {liveProjection && (
                      <Alert
                        type={liveProjection.exceedsBalance ? 'error' : 'success'}
                        showIcon
                        icon={liveProjection.exceedsBalance ? <WarningOutlined /> : <CheckCircleOutlined />}
                        style={{ marginBottom: 16 }}
                        message={
                          liveProjection.exceedsBalance ? (
                            <span>
                              Deduction of {formatNaira(liveProjection.deduction)} exceeds remaining unpaid balance (
                              {formatNaira(amountDue)}).
                            </span>
                          ) : (
                            <span>
                              Deduction: <strong>-{formatNaira(liveProjection.deduction)}</strong> → New Net Total:{' '}
                              <strong>{formatNaira(liveProjection.nextTotal)}</strong> • Remaining Due:{' '}
                              <strong>{formatNaira(liveProjection.nextDue)}</strong>{' '}
                              <Tag color={getStatusTagColor(liveProjection.nextStatus)} style={{ marginLeft: 4 }}>
                                {liveProjection.nextStatus}
                              </Tag>
                            </span>
                          )
                        }
                      />
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        type="primary"
                        htmlType="submit"
                        loading={submitting}
                        disabled={
                          Boolean(liveProjection?.exceedsBalance) ||
                          (mode === 'PRORATED' && (!prorationPreview || prorationPreview.suggestedAdjustmentAmount <= 0))
                        }
                      >
                        {mode === 'FULL_WAIVER' ? 'Confirm Full Waiver' : 'Apply Adjustment'}
                      </Button>
                    </div>
                  </Form>
                ),
              },
              {
                key: 'history',
                label: `Adjustment History (${adjustments.length})`,
                children: (
                  <>
                    {reversingId !== null && (
                      <Card
                        size="small"
                        style={{ marginBottom: 12, background: '#fff2e8', borderColor: '#ffbb96' }}
                      >
                        <Space direction="vertical" style={{ width: '100%' }} size={8}>
                          <Text strong>
                            Reverse Adjustment #{reversingId}
                          </Text>
                          <Input
                            placeholder="Enter reason for reversing this adjustment..."
                            value={reverseReason}
                            onChange={(e) => setReverseReason(e.target.value)}
                          />
                          <Space>
                            <Popconfirm
                              title="Confirm adjustment reversal?"
                              description="This restores the invoice balance and logs a reversal audit entry."
                              onConfirm={() => void handleReverse(reversingId)}
                              okText="Reverse"
                              okButtonProps={{ danger: true }}
                            >
                              <Button danger type="primary" size="small" loading={submittingReverse}>
                                Confirm Reversal
                              </Button>
                            </Popconfirm>
                            <Button
                              size="small"
                              disabled={submittingReverse}
                              onClick={() => {
                                setReversingId(null);
                                setReverseReason('');
                              }}
                            >
                              Cancel
                            </Button>
                          </Space>
                        </Space>
                      </Card>
                    )}

                    <Divider style={{ margin: '8px 0 12px' }} />

                    <Table
                      dataSource={adjustments}
                      columns={historyColumns}
                      rowKey="id"
                      loading={loadingHistory}
                      size="small"
                      pagination={false}
                      locale={{
                        emptyText: (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="No adjustments or waivers recorded for this invoice."
                          />
                        ),
                      }}
                    />
                  </>
                ),
              },
            ]}
          />
        </>
      )}
    </Modal>
  );
};
