import React, { useState, useEffect, useMemo } from 'react';
import { Table, Card, Row, Col, Statistic, Tag, Input, Button, Modal, Form, Select, InputNumber, Space, Typography, message, Tabs, DatePicker, Progress, Divider, Alert, Empty, Spin } from 'antd';
import { PlusOutlined, AuditOutlined, FilterOutlined, BankOutlined, DashboardOutlined, ReloadOutlined, TeamOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { apiClient } from '../../config/axios';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import dayjs from 'dayjs';
import './FinanceLedger.scss';

const { Text, Title } = Typography;
const { Option } = Select;

interface LedgerEntry {
    accountId: string | number;
    playerName: string;
    category: string;
    centreId?: number | null;
    centreCode?: string | null;
    centreName?: string | null;
    broughtForward: number;
    termTuition: number;
    termAdjustments?: number;
    nonFeeCharges: number;
    totalPaid: number;
    outstanding: number;
}

interface ExpenseResponse {
    id: number;
    title: string;
    description: string;
    amount: number;
    category: string;
    expenseDate: string;
    status: string;
    receiptUrl: string;
    termId: number;
    termName: string;
    sessionName: string;
    centreId: number | null;
    centreCode: string | null;
    centreName: string;
    isAcademyWide: boolean;
}

interface ExpenseAuditSummary {
    termId: number;
    termName: string;
    sessionName: string;
    scopeLabel?: string;
    totalInvoicedRevenue: number;
    totalCollectedRevenue?: number;
    totalApprovedExpenses: number;
    netProfitMargin: number;
    netCashFlow?: number;
    breakdownByCategory: Record<string, number>;
}

interface CentreFinanceMetrics {
    centreId: number;
    centreCode: string;
    centreName: string;
    defaultTuitionFee: number;
    activePlayers: number;
    tuitionInvoiced: number;
    otherInvoiced: number;
    totalInvoiced: number;
    totalAdjustments?: number;
    waivedInvoicesCount?: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRatePct: number;
    approvedExpenses: number;
    pendingExpenses: number;
    netCashFlow: number;
    netOperatingMargin: number;
    expenseBreakdownByCategory: Record<string, number>;
    revenueBreakdownByCategory: Record<string, number>;
}

interface FinancialOverviewDTO {
    scope: {
        termId: number;
        termName: string;
        sessionId: number | null;
        sessionName: string;
        isCurrentActive: boolean;
    } | null;
    consolidated: {
        activePlayers: number;
        tuitionInvoiced: number;
        otherInvoiced: number;
        totalInvoiced: number;
        totalAdjustments?: number;
        waivedInvoicesCount?: number;
        totalCollected: number;
        totalOutstanding: number;
        collectionRatePct: number;
        totalDirectExpenses: number;
        totalAcademyWideExpenses: number;
        totalApprovedExpenses: number;
        totalPendingExpenses: number;
        netCashFlow: number;
        netOperatingMargin: number;
        expenseBreakdownByCategory: Record<string, number>;
        revenueBreakdownByCategory: Record<string, number>;
    };
    byCentre: CentreFinanceMetrics[];
    academyWideExpenses: {
        approvedExpenses: number;
        pendingExpenses: number;
        breakdownByCategory: Record<string, number>;
    };
}

interface TermResponseDto {
    id: number;
    name: string;
    isCurrentActive: boolean;
}

interface SessionResponseDto {
    id: number;
    name: string;
    isActive: boolean;
    terms: TermResponseDto[];
}

const formatNaira = (val: number | undefined | null) =>
    `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const FinanceLedger: React.FC = () => {
    const { centres, selectedCentreId, setSelectedCentreId } = useCentre();
    const [activeTab, setActiveTab] = useState<string>('overview');

    // Executive Overview state
    const [overview, setOverview] = useState<FinancialOverviewDTO | null>(null);
    const [loadingOverview, setLoadingOverview] = useState<boolean>(false);
    const [overviewTermId, setOverviewTermId] = useState<number | undefined>(undefined);

    // Ledger state
    const [ledger, setLedger] = useState<LedgerEntry[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [ledgerSearch, setLedgerSearch] = useState<string>('');
    const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('');
    const [ledgerOutstandingFilter, setLedgerOutstandingFilter] = useState<string>('');

    // Expenses state
    const [expenses, setExpenses] = useState<ExpenseResponse[]>([]);
    const [loadingExpenses, setLoadingExpenses] = useState<boolean>(false);
    const [sessions, setSessions] = useState<SessionResponseDto[]>([]);
    const [expenseModalOpen, setExpenseModalOpen] = useState<boolean>(false);
    const [submittingExpense, setSubmittingExpense] = useState<boolean>(false);

    const [auditSummary, setAuditSummary] = useState<ExpenseAuditSummary | null>(null);
    const [, setLoadingAudit] = useState<boolean>(false);

    const [filterStatus, setFilterStatus] = useState<string>('');
    const [filterCategory, setFilterCategory] = useState<string>('');
    const [expenseCentreFilter, setExpenseCentreFilter] = useState<string>('');

    const [form] = Form.useForm();

    // Sync expense centre filter when global centre switcher changes
    useEffect(() => {
        if (selectedCentreId === null) {
            setExpenseCentreFilter('');
        } else {
            setExpenseCentreFilter(String(selectedCentreId));
        }
    }, [selectedCentreId]);

    useEffect(() => {
        fetchCalendarContexts();
    }, []);

    useEffect(() => {
        fetchFinancialOverview(overviewTermId);
    }, [overviewTermId]);

    useEffect(() => {
        fetchLedgerData();
    }, [selectedCentreId]);

    useEffect(() => {
        fetchExpenseLedger();
    }, [filterStatus, filterCategory, expenseCentreFilter]);

    const fetchFinancialOverview = async (termId?: number) => {
        setLoadingOverview(true);
        try {
            const res = await apiClient.get('/finance/overview', {
                params: termId ? { termId } : undefined
            });
            if (res.data?.body) {
                setOverview(res.data.body);
            }
        } catch {
            message.error('Failed to load executive financial overview.');
        } finally {
            setLoadingOverview(false);
        }
    };

    const fetchLedgerData = async () => {
        setLoading(true);
        try {
            const res = await apiClient.get('/finance/ledger-summary', {
                params: selectedCentreId ? { centreId: selectedCentreId } : undefined
            });
            if (res.data && res.data.body) {
                setLedger(res.data.body);
            }
        } catch {
            message.error('Failed to load central student financial ledger.');
        } finally {
            setLoading(false);
        }
    };

    const fetchExpenseLedger = async () => {
        setLoadingExpenses(true);
        try {
            const params: Record<string, string> = {};
            if (filterStatus) params.status = filterStatus;
            if (filterCategory) params.category = filterCategory;
            if (expenseCentreFilter) params.centreId = expenseCentreFilter;

            const res = await apiClient.get('/finance/expenses', { params });
            if (res.data && res.data.body) {
                setExpenses(res.data.body);
            }
        } catch {
            message.error('Could not fetch academy expense records.');
        } finally {
            setLoadingExpenses(false);
        }
    };

    const fetchCalendarContexts = async () => {
        try {
            const res = await apiClient.get('/admin/calendar/sessions/lastfive');
            if (res.data && res.data.body) {
                setSessions(res.data.body);
            }
        } catch {
            console.error('Failed to load academic calendars for configurations.');
        }
    };

    const handleRunFinancialAudit = async (termId: number) => {
        setLoadingAudit(true);
        try {
            const res = await apiClient.get(`/finance/expenses/audit/terms/${termId}`, {
                params: expenseCentreFilter ? { centreId: expenseCentreFilter } : undefined
            });
            if (res.data && res.data.body) {
                setAuditSummary(res.data.body);
                message.success(`Financial audit calculated for ${res.data.body.termName} Term (${res.data.body.scopeLabel || 'All Centres'}).`);
            }
        } catch {
            message.error('Failed to run term profit & margin audit metrics.');
        } finally {
            setLoadingAudit(false);
        }
    };

    const handleRecordExpenseSubmit = async (values: any) => {
        setSubmittingExpense(true);
        try {
            const payload = {
                title: values.title,
                description: values.description,
                amount: values.amount,
                category: values.category,
                expenseDate: values.expenseDate.format('YYYY-MM-DD'),
                receiptUrl: values.receiptUrl,
                termId: values.termId,
                centreId: values.centreId === 'ACADEMY_WIDE' ? null : values.centreId
            };
            await apiClient.post('/finance/expenses', payload);
            message.success('Expense registered and logged under approval queue workflow.');
            setExpenseModalOpen(false);
            form.resetFields();
            fetchExpenseLedger();
            fetchFinancialOverview(overviewTermId);
        } catch {
            message.error('Failed to store expense parameters.');
        } finally {
            setSubmittingExpense(false);
        }
    };

    const handleEvaluateExpense = async (id: number, targetStatus: 'APPROVED' | 'REJECTED') => {
        try {
            await apiClient.patch(`/finance/expenses/${id}/status?status=${targetStatus}`);
            message.success(`Expense successfully marked as ${targetStatus}.`);
            fetchExpenseLedger();
            fetchFinancialOverview(overviewTermId);
            if (auditSummary && auditSummary.termId) {
                handleRunFinancialAudit(auditSummary.termId);
            }
        } catch {
            message.error('Failed to submit evaluation status modification change.');
        }
    };

    const ledgerColumns: ColumnsType<LedgerEntry> = [
        { title: 'Acc #', dataIndex: 'accountId', key: 'accountId', width: 140 },
        { title: 'Player Athlete', dataIndex: 'playerName', key: 'playerName', width: 180, render: (text) => <Text strong>{text}</Text> },
        {
            title: 'Centre',
            dataIndex: 'centreName',
            key: 'centreName',
            width: 145,
            render: (name: string | null, rec) =>
                name ? <Tag color={getCentreTagColor(rec.centreCode || name)} icon={<BankOutlined />}>{name}</Tag> : <Text type="secondary">—</Text>
        },
        { title: 'Category Group', dataIndex: 'category', key: 'category', width: 120 },
        { title: 'Bf Balance', dataIndex: 'broughtForward', key: 'broughtForward', align: 'right', width: 120, render: (val) => `₦${Number(val || 0).toLocaleString()}` },
        { title: 'Tuition Fee', dataIndex: 'termTuition', key: 'termTuition', align: 'right', width: 120, render: (val) => `₦${Number(val || 0).toLocaleString()}` },
        {
            title: 'Adjustments',
            dataIndex: 'termAdjustments',
            key: 'termAdjustments',
            align: 'right',
            width: 125,
            render: (val) => {
                const amt = Number(val || 0);
                return amt > 0 ? (
                    <Tag color="purple" style={{ margin: 0 }}>-₦{amt.toLocaleString()}</Tag>
                ) : (
                    <Text type="secondary">—</Text>
                );
            }
        },
        { title: 'Other Charges', dataIndex: 'nonFeeCharges', key: 'nonFeeCharges', align: 'right', width: 120, render: (val) => `₦${Number(val || 0).toLocaleString()}` },
        { title: 'Total Paid', dataIndex: 'totalPaid', key: 'totalPaid', align: 'right', width: 120, render: (val) => <Text style={{ color: '#00b074' }}>₦{Number(val || 0).toLocaleString()}</Text> },
        { title: 'Outstanding Balance', dataIndex: 'outstanding', key: 'outstanding', align: 'right', width: 140, render: (val) => <Tag color={val > 0 ? 'red' : 'green'}>₦{Number(val || 0).toLocaleString()}</Tag> }
    ];

    const expenseColumns: ColumnsType<ExpenseResponse> = [
        { title: 'Ref ID', dataIndex: 'id', key: 'id', width: 80 },
        {
            title: 'Expenditure Item', dataIndex: 'title', key: 'title', width: 220, render: (text, rec) => (
                <Space direction="vertical" size={0}>
                    <Text strong>{text}</Text>
                    <Text type="secondary" style={{ fontSize: '12px' }}>{rec.description || 'No specs given'}</Text>
                </Space>
            )
        },
        {
            title: 'Cost Centre',
            dataIndex: 'centreName',
            key: 'centreName',
            width: 175,
            render: (name: string, rec) => (
                <Tag color={rec.isAcademyWide ? 'purple' : getCentreTagColor(rec.centreCode || name)} icon={rec.isAcademyWide ? <TeamOutlined /> : <BankOutlined />}>
                    {name}
                </Tag>
            )
        },
        { title: 'Category', dataIndex: 'category', key: 'category', width: 150, render: (cat) => <Tag color="blue">{cat}</Tag> },
        { title: 'Amount', dataIndex: 'amount', key: 'amount', align: 'right', width: 130, render: (amt) => <Text strong style={{ color: '#ff4d4f' }}>₦{Number(amt || 0).toLocaleString()}</Text> },
        { title: 'Date Incurred', dataIndex: 'expenseDate', key: 'expenseDate', width: 120 },
        { title: 'Term Scope Context', dataIndex: 'termName', key: 'termName', width: 170, render: (t, rec) => `${t} (${rec.sessionName})` },
        {
            title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (status) => {
                let color = 'gold';
                if (status === 'APPROVED') color = 'green';
                if (status === 'REJECTED') color = 'red';
                return <Tag color={color}>{status}</Tag>;
            }
        },
        {
            title: 'Audit Actions', key: 'actions', align: 'center', width: 220, fixed: 'right' as const, render: (_, record) => (
                <Space>
                    {record.status === 'PENDING' && (
                        <>
                            <Button type="primary" size="small" ghost onClick={() => handleEvaluateExpense(record.id, 'APPROVED')}>Approve</Button>
                            <Button type="primary" danger size="small" ghost onClick={() => handleEvaluateExpense(record.id, 'REJECTED')}>Reject</Button>
                        </>
                    )}
                    <Button size="small" icon={<AuditOutlined />} onClick={() => handleRunFinancialAudit(record.termId)}>Audit Term</Button>
                </Space>
            )
        }
    ];

    const uniqueLedgerCategories = useMemo(() => {
        const cats = ledger.map((entry) => entry.category).filter(Boolean);
        return Array.from(new Set(cats));
    }, [ledger]);

    const filteredLedger = useMemo(() => {
        return ledger.filter((entry) => {
            if (ledgerSearch) {
                const query = ledgerSearch.toLowerCase();
                const nameMatch = entry.playerName?.toLowerCase().includes(query);
                const accMatch = String(entry.accountId).toLowerCase().includes(query);
                const centreMatch = entry.centreName?.toLowerCase().includes(query);
                if (!nameMatch && !accMatch && !centreMatch) return false;
            }
            if (ledgerCategoryFilter) {
                if (entry.category !== ledgerCategoryFilter) return false;
            }
            if (ledgerOutstandingFilter === 'outstanding') {
                if (entry.outstanding <= 0) return false;
            } else if (ledgerOutstandingFilter === 'cleared') {
                if (entry.outstanding > 0) return false;
            }
            return true;
        });
    }, [ledger, ledgerSearch, ledgerCategoryFilter, ledgerOutstandingFilter]);

    const ledgerSummaryStats = filteredLedger.reduce(
        (summary, entry) => {
            summary.totalAccounts += 1;
            summary.totalInflow += entry.totalPaid || 0;
            summary.totalOutstanding += entry.outstanding || 0;
            return summary;
        },
        { totalAccounts: 0, totalInflow: 0, totalOutstanding: 0 }
    );

    const overviewComparisonRows = useMemo(() => {
        if (!overview) return [];
        const rows: any[] = overview.byCentre.map((c) => ({
            key: `centre-${c.centreId}`,
            label: c.centreName,
            code: c.centreCode,
            type: 'CENTRE',
            activePlayers: c.activePlayers,
            tuitionInvoiced: c.tuitionInvoiced,
            otherInvoiced: c.otherInvoiced,
            totalInvoiced: c.totalInvoiced,
            totalAdjustments: Number(c.totalAdjustments || 0),
            waivedInvoicesCount: Number(c.waivedInvoicesCount || 0),
            totalCollected: c.totalCollected,
            totalOutstanding: c.totalOutstanding,
            collectionRatePct: c.collectionRatePct,
            approvedExpenses: c.approvedExpenses,
            netCashFlow: c.netCashFlow
        }));

        rows.push({
            key: 'academy-wide',
            label: 'Academy-Wide / General Programs',
            code: 'ALL',
            type: 'SHARED',
            activePlayers: null,
            tuitionInvoiced: 0,
            otherInvoiced: 0,
            totalInvoiced: 0,
            totalAdjustments: 0,
            waivedInvoicesCount: 0,
            totalCollected: 0,
            totalOutstanding: 0,
            collectionRatePct: null,
            approvedExpenses: overview.academyWideExpenses.approvedExpenses,
            netCashFlow: -overview.academyWideExpenses.approvedExpenses
        });

        rows.push({
            key: 'consolidated-total',
            label: 'Consolidated Academy Total',
            code: 'TOTAL',
            type: 'TOTAL',
            activePlayers: overview.consolidated.activePlayers,
            tuitionInvoiced: overview.consolidated.tuitionInvoiced,
            otherInvoiced: overview.consolidated.otherInvoiced,
            totalInvoiced: overview.consolidated.totalInvoiced,
            totalAdjustments: Number(overview.consolidated.totalAdjustments || 0),
            waivedInvoicesCount: Number(overview.consolidated.waivedInvoicesCount || 0),
            totalCollected: overview.consolidated.totalCollected,
            totalOutstanding: overview.consolidated.totalOutstanding,
            collectionRatePct: overview.consolidated.collectionRatePct,
            approvedExpenses: overview.consolidated.totalApprovedExpenses,
            netCashFlow: overview.consolidated.netCashFlow
        });

        return rows;
    }, [overview]);

    const comparisonColumns: ColumnsType<any> = [
        {
            title: 'Cost / Revenue Centre',
            dataIndex: 'label',
            key: 'label',
            fixed: 'left',
            render: (label: string, row) => {
                if (row.type === 'TOTAL') return <Text strong style={{ fontSize: 14 }}>{label}</Text>;
                return (
                    <Tag color={row.type === 'SHARED' ? 'purple' : getCentreTagColor(row.code)} style={{ fontWeight: 600 }}>
                        {label}
                    </Tag>
                );
            }
        },
        {
            title: 'Active Players',
            dataIndex: 'activePlayers',
            key: 'activePlayers',
            align: 'center',
            render: (v: number | null, row) => (v === null ? '—' : <Text strong={row.type === 'TOTAL'}>{v}</Text>)
        },
        {
            title: 'Tuition Billed',
            dataIndex: 'tuitionInvoiced',
            key: 'tuitionInvoiced',
            align: 'right',
            render: (v: number, row) => <Text strong={row.type === 'TOTAL'}>{formatNaira(v)}</Text>
        },
        {
            title: 'Programs / Other',
            dataIndex: 'otherInvoiced',
            key: 'otherInvoiced',
            align: 'right',
            render: (v: number, row) => <Text strong={row.type === 'TOTAL'}>{formatNaira(v)}</Text>
        },
        {
            title: 'Total Invoiced',
            dataIndex: 'totalInvoiced',
            key: 'totalInvoiced',
            align: 'right',
            render: (v: number, row) => <Text strong={row.type === 'TOTAL'}>{formatNaira(v)}</Text>
        },
        {
            title: 'Adjustments / Waivers',
            dataIndex: 'totalAdjustments',
            key: 'totalAdjustments',
            align: 'right',
            render: (v: number, row) => {
                const amt = Number(v || 0);
                if (amt <= 0 && !row.waivedInvoicesCount) return <Text type="secondary">—</Text>;
                return (
                    <Text strong={row.type === 'TOTAL'} style={{ color: '#722ed1' }}>
                        -{formatNaira(amt)}
                        {row.waivedInvoicesCount > 0 ? ` (${row.waivedInvoicesCount}w)` : ''}
                    </Text>
                );
            }
        },
        {
            title: 'Cash Collected',
            dataIndex: 'totalCollected',
            key: 'totalCollected',
            align: 'right',
            render: (v: number, row) => (
                <Text strong={row.type === 'TOTAL'} style={{ color: '#059669' }}>{formatNaira(v)}</Text>
            )
        },
        {
            title: 'Outstanding',
            dataIndex: 'totalOutstanding',
            key: 'totalOutstanding',
            align: 'right',
            render: (v: number, row) => (
                <Text strong={row.type === 'TOTAL'} style={{ color: v > 0 ? '#cf1322' : '#52c41a' }}>{formatNaira(v)}</Text>
            )
        },
        {
            title: 'Collection %',
            dataIndex: 'collectionRatePct',
            key: 'collectionRatePct',
            align: 'center',
            width: 120,
            render: (v: number | null) =>
                v === null ? '—' : <Progress percent={Math.min(100, Math.round(v))} size="small" status={v >= 80 ? 'success' : 'active'} />
        },
        {
            title: 'Approved Expenses',
            dataIndex: 'approvedExpenses',
            key: 'approvedExpenses',
            align: 'right',
            render: (v: number, row) => (
                <Text strong={row.type === 'TOTAL'} style={{ color: '#d4380d' }}>{formatNaira(v)}</Text>
            )
        },
        {
            title: 'Net Cash Position',
            dataIndex: 'netCashFlow',
            key: 'netCashFlow',
            align: 'right',
            render: (v: number) => (
                <Tag color={v >= 0 ? 'green' : 'red'} style={{ fontWeight: 700, fontSize: 13 }}>
                    {formatNaira(v)}
                </Tag>
            )
        }
    ];

    return (
        <div className="finance-ledger-root">
            <Tabs activeKey={activeTab} onChange={setActiveTab} type="card">
                <Tabs.TabPane
                    tab={<span><DashboardOutlined /> Executive Financial Overview</span>}
                    key="overview"
                >
                    <Card
                        bordered={false}
                        style={{ marginBottom: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
                        title={
                            <Space wrap>
                                <Title level={4} style={{ margin: 0 }}>Multi-Centre Executive Finance Overview</Title>
                                {overview?.scope && (
                                    <Tag color="blue" style={{ fontWeight: 600 }}>
                                        {overview.scope.sessionName} • {overview.scope.termName}
                                    </Tag>
                                )}
                            </Space>
                        }
                        extra={
                            <Space wrap>
                                <Select
                                    placeholder="Active Term (Default)"
                                    value={overviewTermId}
                                    onChange={(val) => setOverviewTermId(val)}
                                    style={{ width: 220 }}
                                    allowClear
                                >
                                    {sessions.flatMap((s) =>
                                        s.terms.map((t) => (
                                            <Option key={t.id} value={t.id}>
                                                {s.name} — {t.name} {t.isCurrentActive ? '(Active)' : ''}
                                            </Option>
                                        ))
                                    )}
                                </Select>
                                <Button icon={<ReloadOutlined />} onClick={() => fetchFinancialOverview(overviewTermId)} loading={loadingOverview}>
                                    Refresh
                                </Button>
                            </Space>
                        }
                    >
                        <Spin spinning={loadingOverview}>
                            {!overview ? (
                                <Empty description="No financial overview available yet." />
                            ) : (
                                <>
                                    {/* Consolidated Academy KPI Strip */}
                                    <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                                        <Col xs={24} sm={12} lg={6}>
                                            <Card bordered={false} style={{ background: '#f0f5ff', height: '100%' }}>
                                                <Statistic
                                                    title="Academy Gross Invoiced"
                                                    value={overview.consolidated.totalInvoiced}
                                                    precision={2}
                                                    prefix="₦"
                                                    valueStyle={{ color: '#1d39c4', fontWeight: 700 }}
                                                />
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    Tuition: {formatNaira(overview.consolidated.tuitionInvoiced)} • Other: {formatNaira(overview.consolidated.otherInvoiced)}
                                                </Text>
                                                {(Number(overview.consolidated.totalAdjustments || 0) > 0 || Number(overview.consolidated.waivedInvoicesCount || 0) > 0) && (
                                                    <div style={{ marginTop: 4 }}>
                                                        <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                                                            Adjustments: -{formatNaira(overview.consolidated.totalAdjustments)}
                                                            {Number(overview.consolidated.waivedInvoicesCount || 0) > 0
                                                                ? ` • ${overview.consolidated.waivedInvoicesCount} waived`
                                                                : ''}
                                                        </Tag>
                                                    </div>
                                                )}
                                            </Card>
                                        </Col>
                                        <Col xs={24} sm={12} lg={6}>
                                            <Card bordered={false} style={{ background: '#f6ffed', height: '100%' }}>
                                                <Statistic
                                                    title="Total Cash Collected"
                                                    value={overview.consolidated.totalCollected}
                                                    precision={2}
                                                    prefix="₦"
                                                    valueStyle={{ color: '#237804', fontWeight: 700 }}
                                                />
                                                <div style={{ marginTop: 4 }}>
                                                    <Progress percent={Math.min(100, Math.round(overview.consolidated.collectionRatePct))} size="small" strokeColor="#52c41a" />
                                                </div>
                                            </Card>
                                        </Col>
                                        <Col xs={24} sm={12} lg={6}>
                                            <Card bordered={false} style={{ background: '#fff1f0', height: '100%' }}>
                                                <Statistic
                                                    title="Total Approved Expenses"
                                                    value={overview.consolidated.totalApprovedExpenses}
                                                    precision={2}
                                                    prefix="₦"
                                                    valueStyle={{ color: '#cf1322', fontWeight: 700 }}
                                                />
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    Direct: {formatNaira(overview.consolidated.totalDirectExpenses)} • General/HQ: {formatNaira(overview.consolidated.totalAcademyWideExpenses)}
                                                </Text>
                                            </Card>
                                        </Col>
                                        <Col xs={24} sm={12} lg={6}>
                                            <Card
                                                bordered={false}
                                                style={{
                                                    background: overview.consolidated.netCashFlow >= 0 ? '#e6fffb' : '#fff2e8',
                                                    height: '100%'
                                                }}
                                            >
                                                <Statistic
                                                    title="Consolidated Net Cash Flow"
                                                    value={overview.consolidated.netCashFlow}
                                                    precision={2}
                                                    prefix="₦"
                                                    valueStyle={{
                                                        color: overview.consolidated.netCashFlow >= 0 ? '#006d75' : '#ad2102',
                                                        fontWeight: 700
                                                    }}
                                                />
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    Outstanding Receivables: {formatNaira(overview.consolidated.totalOutstanding)}
                                                </Text>
                                            </Card>
                                        </Col>
                                    </Row>

                                    {/* Per-Centre Cards */}
                                    <Title level={5} style={{ marginBottom: 12 }}>Distinct Centre Financial Breakdown</Title>
                                    <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                                        {overview.byCentre.map((c) => (
                                            <Col xs={24} md={12} key={c.centreId}>
                                                <Card
                                                    size="small"
                                                    style={{ borderRadius: 10, border: '1px solid #e5e7eb', height: '100%' }}
                                                    title={
                                                        <Space>
                                                            <Tag color={getCentreTagColor(c.centreCode)} icon={<BankOutlined />} style={{ fontWeight: 700 }}>
                                                                {c.centreName}
                                                            </Tag>
                                                            <Text type="secondary" style={{ fontSize: 12 }}>
                                                                Tuition: {formatNaira(c.defaultTuitionFee)}/term
                                                            </Text>
                                                        </Space>
                                                    }
                                                    extra={
                                                        <Space size={4}>
                                                            <Button
                                                                type="link"
                                                                size="small"
                                                                onClick={() => {
                                                                    setSelectedCentreId(c.centreId);
                                                                    setActiveTab('ledger');
                                                                }}
                                                            >
                                                                Ledger
                                                            </Button>
                                                            <Button
                                                                type="link"
                                                                size="small"
                                                                onClick={() => {
                                                                    setSelectedCentreId(c.centreId);
                                                                    setExpenseCentreFilter(String(c.centreId));
                                                                    setActiveTab('expenses');
                                                                }}
                                                            >
                                                                Expenses
                                                            </Button>
                                                        </Space>
                                                    }
                                                >
                                                    <Row gutter={[12, 12]}>
                                                        <Col span={8}>
                                                            <Statistic title="Active Players" value={c.activePlayers} valueStyle={{ fontSize: 18 }} />
                                                        </Col>
                                                        <Col span={8}>
                                                            <Statistic title="Invoiced" value={c.totalInvoiced} prefix="₦" valueStyle={{ fontSize: 16 }} />
                                                        </Col>
                                                        <Col span={8}>
                                                            <Statistic title="Collected" value={c.totalCollected} prefix="₦" valueStyle={{ fontSize: 16, color: '#059669' }} />
                                                        </Col>
                                                        <Col span={8}>
                                                            <Statistic title="Outstanding" value={c.totalOutstanding} prefix="₦" valueStyle={{ fontSize: 16, color: c.totalOutstanding > 0 ? '#cf1322' : '#52c41a' }} />
                                                        </Col>
                                                        <Col span={8}>
                                                            <Statistic title="Direct Expenses" value={c.approvedExpenses} prefix="₦" valueStyle={{ fontSize: 16, color: '#d4380d' }} />
                                                        </Col>
                                                        <Col span={8}>
                                                            <Statistic
                                                                title="Centre Net Cash"
                                                                value={c.netCashFlow}
                                                                prefix="₦"
                                                                valueStyle={{ fontSize: 16, fontWeight: 700, color: c.netCashFlow >= 0 ? '#237804' : '#cf1322' }}
                                                            />
                                                        </Col>
                                                    </Row>
                                                    <Divider style={{ margin: '12px 0 8px' }} />
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <Text type="secondary" style={{ fontSize: 12 }}>Collection Rate</Text>
                                                        <Space size={6}>
                                                            {Number(c.totalAdjustments || 0) > 0 && (
                                                                <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                                                                    Adj: -{formatNaira(c.totalAdjustments)}
                                                                    {Number(c.waivedInvoicesCount || 0) > 0 ? ` (${c.waivedInvoicesCount} waived)` : ''}
                                                                </Tag>
                                                            )}
                                                            <Text strong style={{ fontSize: 12 }}>{c.collectionRatePct}%</Text>
                                                        </Space>
                                                    </div>
                                                    <Progress percent={Math.min(100, Math.round(c.collectionRatePct))} size="small" showInfo={false} />
                                                    {Object.keys(c.expenseBreakdownByCategory).length > 0 && (
                                                        <div style={{ marginTop: 10 }}>
                                                            <Space wrap size={[4, 4]}>
                                                                {Object.entries(c.expenseBreakdownByCategory).map(([cat, amt]) => (
                                                                    <Tag key={cat} color="volcano" style={{ fontSize: 11 }}>
                                                                        {cat}: {formatNaira(amt)}
                                                                    </Tag>
                                                                ))}
                                                            </Space>
                                                        </div>
                                                    )}
                                                </Card>
                                            </Col>
                                        ))}
                                    </Row>

                                    {/* Academy-Wide / General Programs Overhead Summary */}
                                    <Alert
                                        type="info"
                                        showIcon
                                        icon={<TeamOutlined />}
                                        style={{ marginBottom: 24 }}
                                        message={
                                            <Space wrap>
                                                <Text strong>Academy-Wide / General Programs Overhead (e.g., Camping, Shared HQ):</Text>
                                                <Tag color="purple" style={{ fontWeight: 700 }}>
                                                    Approved: {formatNaira(overview.academyWideExpenses.approvedExpenses)}
                                                </Tag>
                                                {overview.academyWideExpenses.pendingExpenses > 0 && (
                                                    <Tag color="gold">Pending: {formatNaira(overview.academyWideExpenses.pendingExpenses)}</Tag>
                                                )}
                                                <Button
                                                    type="link"
                                                    size="small"
                                                    onClick={() => {
                                                        setExpenseCentreFilter('ACADEMY_WIDE');
                                                        setActiveTab('expenses');
                                                    }}
                                                >
                                                    Inspect Academy-Wide Expenses
                                                </Button>
                                            </Space>
                                        }
                                        description={
                                            Object.keys(overview.academyWideExpenses.breakdownByCategory).length > 0 ? (
                                                <Space wrap style={{ marginTop: 6 }}>
                                                    {Object.entries(overview.academyWideExpenses.breakdownByCategory).map(([cat, amt]) => (
                                                        <Tag key={cat} color="purple">{cat}: {formatNaira(amt)}</Tag>
                                                    ))}
                                                </Space>
                                            ) : (
                                                'No approved academy-wide expenses recorded for this term yet.'
                                            )
                                        }
                                    />

                                    {/* Side-by-Side Comparison Table */}
                                    <Title level={5} style={{ marginBottom: 12 }}>Consolidated Centre Comparison Matrix</Title>
                                    <Table
                                        columns={comparisonColumns}
                                        dataSource={overviewComparisonRows}
                                        pagination={false}
                                        size="middle"
                                        scroll={{ x: 'max-content' }}
                                        rowClassName={(record) => (record.type === 'TOTAL' ? 'consolidated-summary-row' : '')}
                                    />
                                </>
                            )}
                        </Spin>
                    </Card>
                </Tabs.TabPane>

                <Tabs.TabPane tab="Student Account Balances Ledger" key="ledger">
                    <Card title={<Title level={4} style={{ margin: 0 }}>Central Student Accounts Ledger Summary</Title>} bordered={false} style={{ marginBottom: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                        <Row gutter={[16, 16]} style={{ marginBottom: '16px' }}>
                            <Col xs={24} sm={8}>
                                <Card bordered={false} style={{ background: '#f6faff' }}>
                                    <Statistic title="Total Accounts" value={ledgerSummaryStats.totalAccounts} valueStyle={{ color: '#1677ff' }} />
                                </Card>
                            </Col>
                            <Col xs={24} sm={8}>
                                <Card bordered={false} style={{ background: '#f6ffed' }}>
                                    <Statistic title="Total Inflow" value={ledgerSummaryStats.totalInflow} precision={2} prefix="₦" valueStyle={{ color: '#52c41a' }} />
                                </Card>
                            </Col>
                            <Col xs={24} sm={8}>
                                <Card bordered={false} style={{ background: '#fff1f0' }}>
                                    <Statistic title="Total Outstanding Payments" value={ledgerSummaryStats.totalOutstanding} precision={2} prefix="₦" valueStyle={{ color: '#cf1322' }} />
                                </Card>
                            </Col>
                        </Row>

                        <Card style={{ marginBottom: '16px', background: '#fafafa' }} bodyStyle={{ padding: '12px 16px' }}>
                            <Row gutter={[12, 12]} align="middle">
                                <Col xs={24} md={8}>
                                    <Input
                                        placeholder="Search by player name, account #, or centre..."
                                        value={ledgerSearch}
                                        onChange={(e) => setLedgerSearch(e.target.value)}
                                        allowClear
                                        style={{ width: '100%' }}
                                    />
                                </Col>
                                <Col xs={24} sm={8} md={5}>
                                    <Select
                                        placeholder="Filter by Centre"
                                        value={selectedCentreId === null ? 'ALL' : selectedCentreId}
                                        onChange={(val) => setSelectedCentreId(val === 'ALL' ? null : Number(val))}
                                        style={{ width: '100%' }}
                                    >
                                        <Option value="ALL">All Centres</Option>
                                        {centres.map((c) => (
                                            <Option key={c.id} value={c.id}>{c.name}</Option>
                                        ))}
                                    </Select>
                                </Col>
                                <Col xs={12} sm={8} md={5}>
                                    <Select
                                        placeholder="Filter by Category"
                                        value={ledgerCategoryFilter || undefined}
                                        onChange={(v) => setLedgerCategoryFilter(v || '')}
                                        style={{ width: '100%' }}
                                        allowClear
                                    >
                                        {uniqueLedgerCategories.map(cat => (
                                            <Option key={cat} value={cat}>{cat}</Option>
                                        ))}
                                    </Select>
                                </Col>
                                <Col xs={12} sm={8} md={6}>
                                    <Select
                                        placeholder="Filter Outstanding Status"
                                        value={ledgerOutstandingFilter || undefined}
                                        onChange={(v) => setLedgerOutstandingFilter(v || '')}
                                        style={{ width: '100%' }}
                                        allowClear
                                    >
                                        <Option value="outstanding">Has Outstanding Balance</Option>
                                        <Option value="cleared">Cleared (No Balance)</Option>
                                    </Select>
                                </Col>
                            </Row>
                        </Card>

                        <Table
                            columns={ledgerColumns}
                            dataSource={filteredLedger}
                            rowKey="accountId"
                            loading={loading}
                            pagination={{ pageSize: 10 }}
                            scroll={{ x: 'max-content' }}
                        />
                    </Card>
                </Tabs.TabPane>

                <Tabs.TabPane tab="Academy Expenses & Margins Audit" key="expenses">
                    {auditSummary && (
                        <Card
                            title={
                                <Space wrap>
                                    <AuditOutlined style={{ color: '#1890ff' }} />
                                    <Text strong>
                                        Term Financial Margin Audit: {auditSummary.termName} ({auditSummary.sessionName})
                                    </Text>
                                    {auditSummary.scopeLabel && <Tag color="purple">{auditSummary.scopeLabel}</Tag>}
                                </Space>
                            }
                            style={{ marginBottom: '24px', border: '1px solid #1890ff', background: '#f0f5ff' }}
                        >
                            <Row gutter={[16, 16]}>
                                <Col xs={24} sm={6}>
                                    <Statistic title="Invoiced Gross Revenue" value={auditSummary.totalInvoicedRevenue} precision={2} prefix="₦" valueStyle={{ color: '#1d39c4' }} />
                                </Col>
                                <Col xs={24} sm={6}>
                                    <Statistic title="Cash Collected" value={auditSummary.totalCollectedRevenue ?? 0} precision={2} prefix="₦" valueStyle={{ color: '#52c41a' }} />
                                </Col>
                                <Col xs={24} sm={6}>
                                    <Statistic title="Approved Expenses" value={auditSummary.totalApprovedExpenses} precision={2} prefix="₦" valueStyle={{ color: '#ff4d4f' }} />
                                </Col>
                                <Col xs={24} sm={6}>
                                    <Statistic
                                        title="Net Operating Margin"
                                        value={auditSummary.netProfitMargin}
                                        precision={2}
                                        prefix="₦"
                                        valueStyle={{ color: auditSummary.netProfitMargin >= 0 ? '#237804' : '#a8071a', fontWeight: 'bold' }}
                                    />
                                </Col>
                            </Row>

                            {Object.keys(auditSummary.breakdownByCategory).length > 0 && (
                                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px dashed #d9d9d9' }}>
                                    <Text type="secondary" strong style={{ display: 'block', marginBottom: '8px' }}>Approved Costs Distribution Breakdown:</Text>
                                    <Space wrap>
                                        {Object.entries(auditSummary.breakdownByCategory).map(([cat, amt]: [string, number]) => (
                                            <Tag key={cat} color="volcano" style={{ padding: '4px 8px' }}>
                                                {cat}: <strong>₦{amt.toLocaleString()}</strong>
                                            </Tag>
                                        ))}
                                    </Space>
                                </div>
                            )}
                        </Card>
                    )}

                    <Card style={{ marginBottom: '16px' }} bodyStyle={{ padding: '12px 24px' }}>
                        <Row justify="space-between" align="middle" gutter={[16, 16]}>
                            <Col xs={24} md={18}>
                                <Space wrap style={{ width: '100%' }}>
                                    <FilterOutlined style={{ color: '#8c8c8c' }} />
                                    <Select
                                        placeholder="Cost Centre"
                                        value={expenseCentreFilter || 'ALL'}
                                        onChange={(v) => setExpenseCentreFilter(v === 'ALL' ? '' : v)}
                                        style={{ width: 200 }}
                                    >
                                        <Option value="ALL">All Cost Centres</Option>
                                        {centres.map((c) => (
                                            <Option key={c.id} value={String(c.id)}>{c.name}</Option>
                                        ))}
                                        <Option value="ACADEMY_WIDE">Academy-Wide / General</Option>
                                    </Select>
                                    <Select placeholder="Filter Status" value={filterStatus || undefined} onChange={(v) => setFilterStatus(v || '')} style={{ width: 150 }} allowClear>
                                        <Option value="PENDING">Pending Approval</Option>
                                        <Option value="APPROVED">Approved</Option>
                                        <Option value="REJECTED">Rejected</Option>
                                    </Select>
                                    <Select placeholder="Filter Category" value={filterCategory || undefined} onChange={(v) => setFilterCategory(v || '')} style={{ width: 180 }} allowClear>
                                        <Option value="EQUIPMENT">Equipment Purchases</Option>
                                        <Option value="FACILITY_MAINTENANCE">Facility & Grounds</Option>
                                        <Option value="LOGISTICS">Logistics & Events</Option>
                                        <Option value="SALARIES">Staff Salaries & Remunerations</Option>
                                        <Option value="CAMPING">Camping & General Programs</Option>
                                    </Select>
                                </Space>
                            </Col>
                            <Col xs={24} md={6} style={{ textAlign: 'right' }}>
                                <Button
                                    type="primary"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                        form.resetFields();
                                        form.setFieldsValue({
                                            expenseDate: dayjs(),
                                            centreId: selectedCentreId || 'ACADEMY_WIDE'
                                        });
                                        setExpenseModalOpen(true);
                                    }}
                                    block
                                    style={{ maxWidth: '200px' }}
                                >
                                    Log New Expense
                                </Button>
                            </Col>
                        </Row>
                    </Card>

                    <Card title="Operational Expenditures Ledger" bordered={false} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                        <Table
                            columns={expenseColumns}
                            dataSource={expenses}
                            rowKey="id"
                            loading={loadingExpenses}
                            pagination={{ pageSize: 10 }}
                            scroll={{ x: 'max-content' }}
                        />
                    </Card>
                </Tabs.TabPane>
            </Tabs>

            <Modal title="Log Academy Operational Expense" open={expenseModalOpen} onCancel={() => setExpenseModalOpen(false)} footer={null} destroyOnClose>
                <Form form={form} layout="vertical" onFinish={handleRecordExpenseSubmit}>
                    <Form.Item name="title" label="Expense Title / Voucher Header" rules={[{ required: true, message: 'Please input a voucher reference title' }]}>
                        <Input placeholder="e.g. Summer Camp Accommodation or Pitch Rent" />
                    </Form.Item>

                    <Form.Item
                        name="centreId"
                        label="Cost Centre / Allocation Scope"
                        tooltip="Choose a specific centre for direct branch costs, or Academy-Wide for joint programs like Camping."
                        rules={[{ required: true, message: 'Please select a cost centre or Academy-Wide' }]}
                    >
                        <Select placeholder="Select cost centre">
                            {centres.map((c) => (
                                <Option key={c.id} value={c.id}>{c.name}</Option>
                            ))}
                            <Option value="ACADEMY_WIDE">Academy-Wide / General Program (e.g. Camping, HQ)</Option>
                        </Select>
                    </Form.Item>

                    <Row gutter={16}>
                        <Col xs={24} sm={12}>
                            <Form.Item name="amount" label="Overhead Cost Amount (₦)" rules={[{ required: true, message: 'Expense costs required' }]}>
                                <InputNumber min={0.01} style={{ width: '100%' }} placeholder="0.00" formatter={value => `₦ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={(value) => (value ? value.replace(/₦\s?|(,*)/g, '') : '') as any} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                            <Form.Item name="category" label="Expenditure Stream Category" rules={[{ required: true }]}>
                                <Select placeholder="Select Stream Code">
                                    <Option value="EQUIPMENT">Equipment Purchases</Option>
                                    <Option value="FACILITY_MAINTENANCE">Facility & Grounds</Option>
                                    <Option value="LOGISTICS">Logistics & Events</Option>
                                    <Option value="SALARIES">Staff Salaries & Remunerations</Option>
                                    <Option value="CAMPING">Camping & General Programs</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                    </Row>

                    <Row gutter={16}>
                        <Col xs={24} sm={12}>
                            <Form.Item name="expenseDate" label="Incurrence Date Stamp" rules={[{ required: true }]}>
                                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                            <Form.Item name="termId" label="Target Academic Operating Term" rules={[{ required: true, message: 'Must bind to an auditing timeframe context' }]}>
                                <Select placeholder="Link to Phase">
                                    {sessions.flatMap(s => s.terms.map(t => (
                                        <Option key={t.id} value={t.id}>{s.name} — {t.name}</Option>
                                    )))}
                                </Select>
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item name="receiptUrl" label="Receipt Documentation Reference Attachment Link">
                        <Input placeholder="e.g., Cloudinary / S3 receipt link" />
                    </Form.Item>

                    <Form.Item name="description" label="Detailed Specifications Notes">
                        <Input.TextArea rows={3} placeholder="Provide descriptive context for the accounting review trail..." />
                    </Form.Item>

                    <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: '16px' }}>
                        <Space>
                            <Button onClick={() => setExpenseModalOpen(false)}>Cancel</Button>
                            <Button type="primary" htmlType="submit" loading={submittingExpense}>Record Expense Entry</Button>
                        </Space>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};
