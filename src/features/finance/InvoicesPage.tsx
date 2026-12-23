import React, { useState, useEffect, useMemo } from 'react';
import { Table, Card, Tag, Select, Button, Space, Typography, message, Modal, Form, Input, InputNumber, Radio, Alert } from 'antd';
import { PlusOutlined, FileTextOutlined, HistoryOutlined, BankOutlined, SlidersOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { apiClient } from '../../config/axios';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import { InvoiceAdjustmentModal } from './InvoiceAdjustmentModal';

const { Text } = Typography;
const { Option } = Select;

interface InvoiceResponse {
  invoiceId: number;
  accountId?: number;
  playerId: string;
  playerName: string;
  centreId?: number | null;
  centreCode?: string | null;
  centreName?: string | null;
  termDisplayName: string;
  grossAmount?: number;
  discountPercent?: number;
  discountAmount?: number;
  adjustmentAmount?: number;
  totalAmount: number;
  amountDue: number;
  category: string;
  description: string;
  status: string;
  createdAt: string;
}

interface LedgerEntry {
  accountId: string | number;
  playerName: string;
  category: string;
  centreId?: number | null;
  centreCode?: string | null;
  centreName?: string | null;
  discounted?: boolean;
  percentDiscount?: number;
  broughtForward: number;
  termTuition: number;
  termAdjustments?: number;
  nonFeeCharges: number;
  totalPaid: number;
  outstanding: number;
}

// Interfaces matching AcademyCalendarController responses
interface TermResponseDto {
  id: number;
  name: string;
  isCurrentActive: boolean;
  startDate: string;
  endDate: string;
}

interface SessionResponseDto {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  activitiesDescription: string;
  terms: TermResponseDto[];
}

export const InvoicesPage: React.FC = () => {
  const { centres, selectedCentreId, setSelectedCentreId } = useCentre();
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  
  // Filtering States
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sessionFilter, setSessionFilter] = useState<string>('');
  const [termFilter, setTermFilter] = useState<string>('');

  // Dropdown Data Source States
  const [sessions, setSessions] = useState<SessionResponseDto[]>([]);
  const [ledgerAccounts, setLedgerAccounts] = useState<LedgerEntry[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState<boolean>(false);

  // Modal controls
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [invoiceTargetMode, setInvoiceTargetMode] = useState<'SINGLE' | 'BATCH'>('SINGLE');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [form] = Form.useForm();

  const watchedAccountId = Form.useWatch('accountId', form);
  const watchedItemType = Form.useWatch('itemType', form);
  const watchedAmount = Form.useWatch('amount', form);

  const selectedLedgerAccount = useMemo(
    () => ledgerAccounts.find((a) => String(a.accountId) === String(watchedAccountId)) || null,
    [ledgerAccounts, watchedAccountId]
  );

  const discountPreview = useMemo(() => {
    if (
      invoiceTargetMode !== 'SINGLE' ||
      watchedItemType !== 'TUITION' ||
      !selectedLedgerAccount ||
      !selectedLedgerAccount.discounted ||
      !selectedLedgerAccount.percentDiscount ||
      Number(selectedLedgerAccount.percentDiscount) <= 0
    ) {
      return null;
    }
    const pct = Number(selectedLedgerAccount.percentDiscount);
    const gross = Number(watchedAmount || 0);
    const discountAmt = Math.round(((gross * pct) / 100) * 100) / 100;
    const net = Math.max(0, Math.round((gross - discountAmt) * 100) / 100);
    return { pct, gross, discountAmt, net };
  }, [invoiceTargetMode, watchedItemType, selectedLedgerAccount, watchedAmount]);

  // Payment modal controls
  const [isPaymentModalVisible, setIsPaymentModalVisible] = useState<boolean>(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string | number | null>(null);
  const [unpaidInvoices, setUnpaidInvoices] = useState<InvoiceResponse[]>([]);
  const [loadingUnpaidInvoices, setLoadingUnpaidInvoices] = useState<boolean>(false);
  const [postingPayment, setPostingPayment] = useState<boolean>(false);
  const [paymentForm] = Form.useForm();

  // Payment History modal controls
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState<boolean>(false);
  const [selectedInvoiceForHistory, setSelectedInvoiceForHistory] = useState<InvoiceResponse | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Invoice Adjustment & Proration modal controls
  const [isAdjustmentModalVisible, setIsAdjustmentModalVisible] = useState<boolean>(false);
  const [selectedInvoiceForAdjustment, setSelectedInvoiceForAdjustment] = useState<InvoiceResponse | null>(null);

  const openAdjustmentModal = (record: InvoiceResponse) => {
    setSelectedInvoiceForAdjustment(record);
    setIsAdjustmentModalVisible(true);
  };

  const openHistoryModal = async (record: InvoiceResponse) => {
    setSelectedInvoiceForHistory(record);
    setIsHistoryModalVisible(true);
    setLoadingHistory(true);
    try {
      const response = await apiClient.get(`/finance/invoices/${record.invoiceId}/part-payments`);
      if (response.data && response.data.success && Array.isArray(response.data.body)) {
        setPaymentHistory(response.data.body);
      } else {
        setPaymentHistory([]);
      }
    } catch {
      message.error("Failed to load invoice payment history.");
      setPaymentHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleAccountChange = async (accId: string | number | null) => {
    setSelectedAccountId(accId);
    setUnpaidInvoices([]);
    paymentForm.setFieldsValue({ invoiceIds: [], amountPaid: null });
    
    if (!accId) return;
    
    setLoadingUnpaidInvoices(true);
    try {
      const response = await apiClient.get(`/finance/invoices/finance/accounts/${accId}/unsettled-invoices`);
      if (response.data && response.data.success && Array.isArray(response.data.body)) {
        setUnpaidInvoices(response.data.body);
      } else {
        setUnpaidInvoices([]);
      }
    } catch {
      message.error("Failed to fetch open invoices for this account.");
      setUnpaidInvoices([]);
    } finally {
      setLoadingUnpaidInvoices(false);
    }
  };

  const handleInvoicesChange = (selectedIds: number[]) => {
    const sum = unpaidInvoices
      .filter(inv => selectedIds.includes(inv.invoiceId))
      .reduce((acc, inv) => acc + inv.amountDue, 0);
    
    paymentForm.setFieldsValue({
      amountPaid: sum > 0 ? sum : null
    });
  };

  const handlePostPayment = async (values: any) => {
    if (!selectedAccountId) return;
    setPostingPayment(true);
    try {
      const payload = {
        accountId: String(selectedAccountId),
        amountPaid: values.amountPaid,
        invoiceIds: values.invoiceIds
      };

      const response = await apiClient.post('/finance/payments', payload);
      if (response.data && response.data.success) {
        message.success(response.data.message || 'Payment applied successfully.');
        setIsPaymentModalVisible(false);
        paymentForm.resetFields();
        fetchInvoices(statusFilter, sessionFilter, termFilter);
      } else {
        throw new Error(response.data?.message || 'Failed to post payment.');
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || error.message || 'Failed to post payment.');
    } finally {
      setPostingPayment(false);
    }
  };

  // 1. Fetch sessions from the newly discovered calendar API
  const fetchCalendarData = async () => {
    try {
      const response = await apiClient.get('/admin/calendar/sessions/lastfive');
      if (response?.data?.success && Array.isArray(response.data.body)) {
        setSessions(response.data.body);
      }
    } catch (error) {
      console.error("Failed to load calendar sessions:", error);
    }
  };

  const fetchLedgerAccounts = async () => {
    setLoadingAccounts(true);
    try {
      const response = await apiClient.get('/finance/ledger-summary');
      if (response?.data?.success && Array.isArray(response.data.body)) {
        setLedgerAccounts(response.data.body);
      }
    } catch (error) {
      console.error("Failed to sync ledger matrix selections:", error);
    } finally {
      setLoadingAccounts(false);
    }
  };

  // 2. Consume multi-parameter filters directly within our fetch pipeline
  const fetchInvoices = async (status: string, session: string, term: string, centreId: number | null = selectedCentreId) => {
    setLoading(true);
    try {
      const response = await apiClient.get('/finance/invoices', {
        params: {
          ...(status && { status }),
          ...(session && { session }),
          ...(term && { term }),
          ...(centreId && { centreId })
        }
      });

      if (response?.data?.success && Array.isArray(response.data.body)) {
        setInvoices(response.data.body);
      } else {
        throw new Error(response.data?.message || "Invalid API response structure.");
      }
    } catch (error: any) {
      console.error("Invoice response verification failed:", error);
      message.error(error.message || "Failed to load invoice records.");
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices(statusFilter, sessionFilter, termFilter, selectedCentreId);
  }, [statusFilter, sessionFilter, termFilter, selectedCentreId]);

  useEffect(() => {
    fetchCalendarData();
    fetchLedgerAccounts();
  }, []);

  // Compute available terms dynamically based on the chosen session filter
  const availableTerms = useMemo(() => {
    if (!sessionFilter) return [];
    const matchedSession = sessions.find(s => s.name === sessionFilter);
    return matchedSession ? matchedSession.terms : [];
  }, [sessionFilter, sessions]);

  // Handle cascading reset if chosen session changes
  const handleSessionChange = (value: string) => {
    setSessionFilter(value);
    setTermFilter(''); // Reset term filter on session alteration
  };

  const handleCreateInvoice = async (values: any) => {
    setSubmitting(true);
    try {
      const isBatch = invoiceTargetMode === 'BATCH';
      const payload = {
        accountId: !isBatch && values.accountId ? String(values.accountId) : null,
        centreId: isBatch && values.batchCentreId && values.batchCentreId !== 'ALL' ? Number(values.batchCentreId) : undefined,
        amount: values.amount,
        itemType: values.itemType,
        description: values.description
      };

      const response = await apiClient.post('/finance/invoices', payload);

      if (response.data && response.data.success) {
        message.success(isBatch ? 'Batch invoices issued successfully.' : 'Invoice issued successfully.');
        setIsModalVisible(false);
        setInvoiceTargetMode('SINGLE');
        form.resetFields();
        fetchInvoices(statusFilter, sessionFilter, termFilter, selectedCentreId);
      } else {
        throw new Error(response.data?.message || 'Invoice publishing validation rejection.');
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || error.message || 'Failed to dispatch invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<InvoiceResponse> = [
    {
      title: 'Invoice ID',
      dataIndex: 'invoiceId',
      key: 'invoiceId',
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: 'Player Name',
      dataIndex: 'playerName',
      key: 'playerName',
      render: (text) => <Text strong className="capitalize-text">{text}</Text>
    },
    {
      title: 'Centre',
      dataIndex: 'centreName',
      key: 'centreName',
      render: (name: string | null, rec) =>
        name ? <Tag color={getCentreTagColor(rec.centreCode || name)} icon={<BankOutlined />}>{name}</Tag> : <Text type="secondary">—</Text>
    },
    {
      title: 'Session Phase',
      dataIndex: 'termDisplayName',
      key: 'termDisplayName',
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <Tag color="blue">{category}</Tag>,
    },
    {
      title: 'Total Amount',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      render: (val, record) => {
        const hasDiscount = Number(record.discountPercent || 0) > 0;
        const adjAmt = Number(record.adjustmentAmount || 0);
        const hasAdjustment = adjAmt > 0;
        if (!hasDiscount && !hasAdjustment) {
          return `₦${val.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
        }
        return (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 600 }}>₦{val.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <div style={{ fontSize: 11, display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 4 }}>
              <Text delete type="secondary">
                ₦{Number(record.grossAmount ?? val).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </Text>
              {hasDiscount && (
                <Tag color="green" style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 4px' }}>
                  -{record.discountPercent}%
                </Tag>
              )}
              {hasAdjustment && (
                <Tag color="purple" style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 4px' }}>
                  Adj -₦{adjAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </Tag>
              )}
            </div>
          </div>
        );
      }
    },
    {
      title: 'Amount Due',
      dataIndex: 'amountDue',
      key: 'amountDue',
      align: 'right',
      render: (val, record) => {
        if (String(record.status || '').toUpperCase() === 'WAIVED') {
          return <Tag color="purple">Waived</Tag>;
        }
        return val === 0 ? (
          <Tag color="green">Settled</Tag>
        ) : (
          <Tag color="red" style={{ fontWeight: 600 }}>₦{val.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Tag>
        );
      }
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      align: 'center',
      render: (status: string) => {
        let color = 'default';
        if (status === 'SETTLED') color = 'green';
        if (status === 'WAIVED') color = 'purple';
        if (status === 'PARTIALLY_PAID') color = 'orange';
        if (status === 'UNSETTLED') color = 'red';
        return <Tag color={color} style={{ fontWeight: 600 }}>{status}</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'center',
      render: (_, record) => {
        const isClosed = record.status === 'WAIVED' || record.amountDue <= 0;
        return (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              icon={<SlidersOutlined />}
              onClick={() => openAdjustmentModal(record)}
            >
              {isClosed ? 'Adjustments' : 'Adjust / Waive'}
            </Button>
            <Button
              type="link"
              size="small"
              icon={<HistoryOutlined />}
              onClick={() => openHistoryModal(record)}
            >
              History
            </Button>
          </Space>
        );
      }
    }
  ];

  return (
    <div className="finance-invoices-container" style={{ padding: '24px' }}>
      <div className="page-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <Space direction="horizontal" align="center">
          <FileTextOutlined style={{ fontSize: '28px', color: '#1890ff' }} />
          <div>
            <h1 style={{ fontSize: 'calc(1.2rem + 1vw)', margin: '0 0 4px 0' }}>Invoice Registry</h1>
            <p style={{ color: '#637381', margin: 0, fontSize: '13px' }}>View distributed statements, check dynamic tracking parameters, and process billing adjustments.</p>
          </div>
        </Space>
        
        <Space>
          <Button 
            type="default" 
            size="large"
            onClick={() => {
              setSelectedAccountId(null);
              setUnpaidInvoices([]);
              paymentForm.resetFields();
              setIsPaymentModalVisible(true);
            }}
          >
            Post Payment
          </Button>
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            size="large"
            onClick={() => setIsModalVisible(true)}
          >
            Create New Invoice
          </Button>
        </Space>
      </div>

      <Card bordered={false} style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.01)' }}>
        {/* Dynamic Multi-Parameter Filtering Operations Panel */}
        <div style={{ marginBottom: '24px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <Space direction="vertical" size={2}>
            <Text type="secondary" style={{ fontSize: '12px' }}>Training Centre</Text>
            <Select
              value={selectedCentreId === null ? 'ALL' : selectedCentreId}
              style={{ width: 180 }}
              onChange={(val) => setSelectedCentreId(val === 'ALL' ? null : Number(val))}
            >
              <Option value="ALL">All Centres</Option>
              {centres.map(c => (
                <Option key={c.id} value={c.id}>{c.name}</Option>
              ))}
            </Select>
          </Space>

          <Space direction="vertical" size={2}>
            <Text type="secondary" style={{ fontSize: '12px' }}>Status Context</Text>
            <Select
              value={statusFilter}
              style={{ width: 180 }}
              onChange={setStatusFilter}
            >
              <Option value="">All Statuses</Option>
              <Option value="UNSETTLED">Unsettled</Option>
              <Option value="PARTIALLY_PAID">Partially Paid</Option>
              <Option value="SETTLED">Settled</Option>
              <Option value="WAIVED">Waived</Option>
            </Select>
          </Space>

          <Space direction="vertical" size={2}>
            <Text type="secondary" style={{ fontSize: '12px' }}>Academic Session</Text>
            <Select
              value={sessionFilter}
              style={{ width: 180 }}
              onChange={handleSessionChange}
              placeholder="Select Session"
            >
              <Option value="">All Sessions</Option>
              {sessions.map(s => (
                <Option key={s.id} value={s.name}>{s.name}</Option>
              ))}
            </Select>
          </Space>

          <Space direction="vertical" size={2}>
            <Text type="secondary" style={{ fontSize: '12px' }}>Progression Phase</Text>
            <Select
              value={termFilter}
              style={{ width: 190 }}
              onChange={setTermFilter}
              disabled={!sessionFilter}
              placeholder="Choose Phase"
            >
              <Option value="">All Phases</Option>
              {availableTerms.map(t => (
                <Option key={t.id} value={t.name}>{t.name}</Option>
              ))}
            </Select>
          </Space>
        </div>

        <Table 
          columns={columns} 
          dataSource={invoices} 
          rowKey="invoiceId" 
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          className="premium-table"
        />
      </Card>

      {/* Creation Modal */}
      <Modal
        title="Issue New Invoice Statement"
        open={isModalVisible}
        onCancel={() => { if(!submitting) { setIsModalVisible(false); form.resetFields(); } }}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreateInvoice} style={{ marginTop: '16px' }}>
          <Form.Item label="Billing Scope">
            <Radio.Group
              value={invoiceTargetMode}
              onChange={(e) => setInvoiceTargetMode(e.target.value)}
              buttonStyle="solid"
              style={{ width: '100%' }}
            >
              <Radio.Button value="SINGLE" style={{ width: '50%', textAlign: 'center' }}>Single Athlete</Radio.Button>
              <Radio.Button value="BATCH" style={{ width: '50%', textAlign: 'center' }}>Batch (Centre / All)</Radio.Button>
            </Radio.Group>
          </Form.Item>

          {invoiceTargetMode === 'SINGLE' ? (
            <Form.Item 
              name="accountId" 
              label="Select Athlete Target Account"
              rules={[{ required: true, message: 'Please select a target account' }]}
            >
              <Select 
                showSearch 
                loading={loadingAccounts} 
                placeholder="Choose player ledger profile" 
                allowClear
                filterOption={(input, option) => {
                  if (!option) return false;
                  const childrenText = String(option.children || '').toLowerCase();
                  const valueText = String(option.value || '').toLowerCase();
                  const searchInput = input.toLowerCase();
                  return childrenText.includes(searchInput) || valueText.includes(searchInput);
                }}
              >
                {ledgerAccounts.map(item => (
                  <Option key={item.accountId} value={item.accountId}>
                    {item.playerName} ({item.category}{item.centreName ? ` • ${item.centreName}` : ''}{item.discounted && Number(item.percentDiscount) > 0 ? ` • ${item.percentDiscount}% off` : ''})
                  </Option>
                ))}
              </Select>
            </Form.Item>
          ) : (
            <Form.Item
              name="batchCentreId"
              label="Target Centre for Batch Invoicing"
              initialValue={selectedCentreId || 'ALL'}
              rules={[{ required: true, message: 'Please choose a centre scope' }]}
            >
              <Select>
                <Option value="ALL">All Centres (All Active Athletes)</Option>
                {centres.map((c) => (
                  <Option key={c.id} value={c.id}>{c.name} Only</Option>
                ))}
              </Select>
            </Form.Item>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <Form.Item name="itemType" label="Charge Item Category" rules={[{ required: true }]}>
              <Select placeholder="Select item type">
                <Option value="TUITION">Tuition Fee Allocation</Option>
                <Option value="CAMPING">Camping / General Program Fee</Option>
                <Option value="JERSEY">Official Matchday Jersey Kit</Option>
                <Option value="REGISTRATION">New Registration Assessment Fee</Option>
                <Option value="TOURNAMENT">League/Tournament Entry Pass</Option>
              </Select>
            </Form.Item>

            <Form.Item name="amount" label="Invoice Billing Cost (₦)" rules={[{ required: true }, { type: 'number', min: 0.01 }]}>
              <InputNumber 
                style={{ width: '100%' }} 
                min={0.01} 
                placeholder="0.00" 
                formatter={value => `₦ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(value) => (value ? value.replace(/₦\s?|(,*)/g, '') : '') as any}
              />
            </Form.Item>
          </div>

          {discountPreview && (
            <Alert
              type="success"
              showIcon
              style={{ marginBottom: 16 }}
              message={
                discountPreview.gross > 0 ? (
                  <span>
                    <strong>{discountPreview.pct}% tuition discount</strong> will be applied automatically:
                    {' '}−₦{discountPreview.discountAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    {' '}→ <strong>Net invoice: ₦{discountPreview.net.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                  </span>
                ) : (
                  <span>
                    <strong>{discountPreview.pct}% tuition discount</strong> is active on this account and will be applied automatically.
                  </span>
                )
              }
            />
          )}

          {invoiceTargetMode === 'BATCH' && watchedItemType === 'TUITION' && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="Per-athlete tuition discounts configured on discounted accounts will be applied automatically."
            />
          )}

          <Form.Item name="description" label="Statement Description / Specifications" rules={[{ required: true }]}>
            <Input.TextArea rows={3} placeholder="Provide details..." />
          </Form.Item>

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: '24px' }}>
            <Space>
              <Button disabled={submitting} onClick={() => setIsModalVisible(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>Post Statement</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Post Payment Modal */}
      <Modal
        title="Post Payment Allocation Statement"
        open={isPaymentModalVisible}
        onCancel={() => { if(!postingPayment) { setIsPaymentModalVisible(false); paymentForm.resetFields(); } }}
        footer={null}
        destroyOnClose
      >
        <Form form={paymentForm} layout="vertical" onFinish={handlePostPayment} style={{ marginTop: '16px' }}>
          <Form.Item 
            name="accountId" 
            label="Select Athlete Target Account"
            rules={[{ required: true, message: 'Please select a target account' }]}
          >
            <Select 
              showSearch 
              loading={loadingAccounts} 
              placeholder="Search and select player account" 
              allowClear
              onChange={handleAccountChange}
              optionLabelProp="label"
              filterOption={(input, option) => {
                if (!option) return false;
                const labelText = String(option.label || '').toLowerCase();
                const searchInput = input.toLowerCase();
                return labelText.includes(searchInput);
              }}
            >
              {ledgerAccounts.map(item => (
                <Option key={item.accountId} value={item.accountId} label={`${item.playerName}${item.centreName ? ` (${item.centreName})` : ''}`}>
                  {item.playerName} ({item.category}{item.centreName ? ` • ${item.centreName}` : ''})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item 
            name="invoiceIds" 
            label="Select Target Invoice(s)" 
            rules={[{ required: true, message: 'Please select at least one invoice' }]}
          >
            <Select
              mode="multiple"
              placeholder={selectedAccountId ? "Choose one or more unsettled invoices" : "Please select an account first"}
              loading={loadingUnpaidInvoices}
              disabled={!selectedAccountId}
              onChange={handleInvoicesChange}
              optionLabelProp="label"
            >
              {unpaidInvoices.map(inv => (
                <Option 
                  key={inv.invoiceId} 
                  value={inv.invoiceId}
                  label={`[${inv.category}] #${inv.invoiceId} - ₦${inv.amountDue.toLocaleString()}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <Text strong>[{inv.category}] #{inv.invoiceId}</Text>
                    <Text type="danger" strong>₦{inv.amountDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
                  </div>
                  <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
                    {inv.termDisplayName} • {inv.description || 'No description'}
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item 
            name="amountPaid" 
            label="Remittance Amount Paid (₦)" 
            rules={[
              { required: true, message: 'Please input the amount paid' }, 
              { type: 'number', min: 0.01, message: 'Amount paid must be greater than zero' }
            ]}
          >
            <InputNumber 
              style={{ width: '100%' }} 
              min={0.01} 
              placeholder="0.00" 
              formatter={value => `₦ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => (value ? value.replace(/₦\s?|(,*)/g, '') : '') as any}
            />
          </Form.Item>

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: '24px' }}>
            <Space>
              <Button disabled={postingPayment} onClick={() => setIsPaymentModalVisible(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={postingPayment}>Post Payment</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
      {/* Payment History Modal */}
      <Modal
        title={`Payment History — Invoice #${selectedInvoiceForHistory?.invoiceId}`}
        open={isHistoryModalVisible}
        onCancel={() => { setIsHistoryModalVisible(false); setPaymentHistory([]); }}
        footer={[
          <Button key="close" onClick={() => setIsHistoryModalVisible(false)}>
            Close
          </Button>
        ]}
        width={650}
        destroyOnClose
      >
        <Table
          dataSource={paymentHistory}
          rowKey="allocationId"
          loading={loadingHistory}
          size="small"
          pagination={false}
          columns={[
            {
              title: 'Payment ID',
              dataIndex: 'paymentId',
              key: 'paymentId',
              render: (id) => <Text strong>PAY-{id}</Text>
            },
            {
              title: 'Amount Paid',
              dataIndex: 'amountPaid',
              key: 'amountPaid',
              align: 'right',
              render: (val) => <Text style={{ color: '#52c41a', fontWeight: 600 }}>₦{val.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
            },
            {
              title: 'Payment Date',
              dataIndex: 'paymentDate',
              key: 'paymentDate',
              render: (date) => date ? new Date(date).toLocaleString('en-GB', { hour12: false }).replace(',', '') : '—'
            },
            {
              title: 'Reference Number',
              dataIndex: 'referenceNumber',
              key: 'referenceNumber',
              render: (ref) => <Tag color="blue">{ref}</Tag>
            }
          ]}
        />
      </Modal>

      {/* Invoice Adjustment, Proration & Waiver Modal */}
      <InvoiceAdjustmentModal
        open={isAdjustmentModalVisible}
        invoice={selectedInvoiceForAdjustment}
        onClose={() => {
          setIsAdjustmentModalVisible(false);
          setSelectedInvoiceForAdjustment(null);
        }}
        onUpdated={() => {
          void fetchInvoices(statusFilter, sessionFilter, termFilter, selectedCentreId);
          void fetchLedgerAccounts();
        }}
      />
    </div>
  );
};