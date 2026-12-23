import React, { useState, useEffect } from 'react';
import { Card, Avatar, Tag, Row, Col, Typography, Spin, Timeline, Alert, Table, Select, Empty, Statistic, Tabs, Divider, Space, Button, Radio, Tooltip } from 'antd';
import { UserOutlined, CalendarOutlined, TrophyOutlined, WalletOutlined, FileTextOutlined, UserAddOutlined, MessageOutlined } from '@ant-design/icons';
import { apiClient } from '../../config/axios';
import { LogoutButton } from '../auth/LogoutButton';
import { getAuthToken } from '../../utils/authSession';
import { RegisterChildDrawer } from './RegisterChildDrawer';
import { getCentreTagColor } from '../../context/CentreContext';
import { PortalAssessmentsPanel } from '../assessments/PortalAssessmentsPanel';
import { PlayerDevelopmentPanel } from '../physical/PlayerDevelopmentPanel';
import { ParentTestimonialsTab } from './ParentTestimonialsTab';
import { ADJUSTMENT_TYPE_LABELS } from '../finance/invoiceAdjustmentApi';
import type { InvoiceAdjustmentType } from '../finance/invoiceAdjustmentApi';
import './ParentDashboard.scss';

const { Title, Text } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;

export const ParentDashboard: React.FC = () => {
    const [loading, setLoading] = useState<boolean>(true);
    const [dashboardData, setDashboardData] = useState<any>(null);
    const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
    const [childDetails, setChildDetails] = useState<any>(null);
    const [loadingChild, setLoadingChild] = useState<boolean>(false);
    const [registerOpen, setRegisterOpen] = useState<boolean>(false);
    const [reloadKey, setReloadKey] = useState<number>(0);
    const [activePortalTab, setActivePortalTab] = useState<string>('athletes');
    const [invoiceViewFilter, setInvoiceViewFilter] = useState<'OUTSTANDING' | 'ALL'>('OUTSTANDING');

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const res = await apiClient.get('/portal/parent/dashboard');
                const data = res.data?.body || res.data;
                setDashboardData(data);
                
                if (data.children && data.children.length > 0) {
                    setSelectedChildId((prev) => prev ?? data.children[0].id);
                }
            } catch (err) {
                console.error("Failed to retrieve parent portal data.");
            } finally {
                setLoading(false);
            }
        };
        fetchDashboard();
    }, [reloadKey]);

    useEffect(() => {
        if (!selectedChildId) return;
        
        const fetchChildDetails = async () => {
            setLoadingChild(true);
            try {
                const res = await apiClient.get(`/portal/parent/child/${selectedChildId}`);
                setChildDetails(res.data?.body || res.data);
            } catch (err) {
                console.error("Failed to retrieve child details.");
            } finally {
                setLoadingChild(false);
            }
        };
        fetchChildDetails();
    }, [selectedChildId]);

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '100px 0' }}>
                <Spin size="large" tip="Loading parent profile & statements..." />
            </div>
        );
    }

    if (!dashboardData || !dashboardData.parent) {
        return (
            <div style={{ padding: '24px' }}>
                <Alert type="error" message="Profile error" description="Unable to load parent dashboard information." showIcon />
            </div>
        );
    }

    const { parent, children, invoices = [], payments = [], assessments = [], financialSummary } = dashboardData;

    // Calculate outstanding financial metrics using server-computed net balances
    const outstandingInvoices = invoices.filter(
        (inv: any) => inv.status !== 'PAID' && inv.status !== 'SETTLED' && inv.status !== 'WAIVED'
    );
    const displayedInvoices = invoiceViewFilter === 'ALL' ? invoices : outstandingInvoices;
    const totalDiscountSavings =
        financialSummary?.totalDiscountSavings !== undefined
            ? Number(financialSummary.totalDiscountSavings)
            : invoices.reduce((sum: number, inv: any) => sum + (Number(inv.discountAmount) || 0), 0);
    const totalAdjustmentSavings =
        financialSummary?.totalAdjustmentSavings !== undefined
            ? Number(financialSummary.totalAdjustmentSavings)
            : invoices.reduce((sum: number, inv: any) => sum + (Number(inv.adjustmentAmount) || 0), 0);
    const outstandingBalance =
        financialSummary?.totalOutstanding !== undefined
            ? Number(financialSummary.totalOutstanding)
            : outstandingInvoices.reduce((sum: number, inv: any) => sum + (Number(inv.amountDue ?? inv.amount) || 0), 0);
    const outstandingGrossTotal = outstandingInvoices.reduce(
        (sum: number, inv: any) => sum + Number(inv.grossAmount ?? inv.amount ?? 0),
        0
    );
    const outstandingDiscountTotal = outstandingInvoices.reduce(
        (sum: number, inv: any) => sum + Number(inv.discountAmount ?? 0),
        0
    );
    const outstandingAdjustmentTotal = outstandingInvoices.reduce(
        (sum: number, inv: any) => sum + Number(inv.adjustmentAmount ?? 0),
        0
    );

    // Columns config for invoices ledger table
    const invoiceColumns = [
        {
            title: 'Invoice Ref',
            dataIndex: 'invoiceNumber',
            key: 'invoiceNumber',
            render: (ref: string) => <Text strong><FileTextOutlined /> {ref}</Text>
        },
        {
            title: 'Student/Athlete',
            dataIndex: 'player',
            key: 'player',
            render: (player: any) => <Text>{player ? `${player.firstName} ${player.lastName}` : '—'}</Text>
        },
        {
            title: 'Category / Phase',
            dataIndex: 'category',
            key: 'category',
            render: (category: string, record: any) => (
                <div>
                    <Tag color="blue" style={{ marginBottom: 2 }}>{category || 'TUITION'}</Tag>
                    {record.termDisplayName && record.termDisplayName !== 'N/A' && (
                        <div style={{ fontSize: 11, color: '#8c8c8c' }}>{record.termDisplayName}</div>
                    )}
                </div>
            )
        },
        {
            title: 'Issue Date',
            dataIndex: 'issueDate',
            key: 'issueDate'
        },
        {
            title: 'Gross Amount',
            dataIndex: 'grossAmount',
            key: 'grossAmount',
            align: 'right' as const,
            render: (gross: number, record: any) => {
                const grossVal = Number(gross ?? record.amount ?? 0);
                const hasReduction = Number(record.discountPercent || 0) > 0 || Number(record.adjustmentAmount || 0) > 0;
                return hasReduction ? (
                    <Text delete type="secondary">₦{grossVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
                ) : (
                    <Text>₦{grossVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
                );
            }
        },
        {
            title: 'Discount',
            dataIndex: 'discountPercent',
            key: 'discountPercent',
            align: 'right' as const,
            render: (pct: number, record: any) => {
                const percent = Number(pct || 0);
                const discAmt = Number(record.discountAmount || 0);
                if (percent <= 0 && discAmt <= 0) {
                    return <Text type="secondary">—</Text>;
                }
                return (
                    <Tag color="green" style={{ fontWeight: 600, margin: 0 }}>
                        -{percent}% (-₦{discAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })})
                    </Tag>
                );
            }
        },
        {
            title: 'Term Adjustment',
            dataIndex: 'adjustmentAmount',
            key: 'adjustmentAmount',
            align: 'right' as const,
            render: (adj: number, record: any) => {
                const adjAmt = Number(adj || 0);
                if (adjAmt <= 0) {
                    return <Text type="secondary">—</Text>;
                }
                const activeAdjustments = Array.isArray(record.adjustments)
                    ? record.adjustments.filter((a: any) => Number(a.amount) > 0)
                    : [];
                const latestReason = activeAdjustments[0]?.reason;
                const latestType = activeAdjustments[0]?.type as InvoiceAdjustmentType | undefined;
                const tooltipText =
                    activeAdjustments.length > 0
                        ? activeAdjustments
                              .map(
                                  (a: any) =>
                                      `${ADJUSTMENT_TYPE_LABELS[a.type as InvoiceAdjustmentType] || a.type}: ${a.reason}`
                              )
                              .join(' | ')
                        : 'Term-specific tuition adjustment';

                return (
                    <Tooltip title={tooltipText}>
                        <div style={{ textAlign: 'right' }}>
                            <Tag color="purple" style={{ fontWeight: 600, margin: 0 }}>
                                -₦{adjAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </Tag>
                            {(latestType || latestReason) && (
                                <div style={{ fontSize: 11, color: '#722ed1', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginLeft: 'auto' }}>
                                    {latestType ? ADJUSTMENT_TYPE_LABELS[latestType] || latestType : latestReason}
                                </div>
                            )}
                        </div>
                    </Tooltip>
                );
            }
        },
        {
            title: 'Net Billed',
            dataIndex: 'amount',
            key: 'amount',
            align: 'right' as const,
            render: (amt: number) => <Text strong>₦{Number(amt || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
        },
        {
            title: 'Amount Due',
            dataIndex: 'amountDue',
            key: 'amountDue',
            align: 'right' as const,
            render: (due: number, record: any) => {
                if (String(record.status || '').toUpperCase() === 'WAIVED') {
                    return <Tag color="purple">Waived</Tag>;
                }
                const dueVal = Number(due ?? record.amount ?? 0);
                return dueVal === 0 ? (
                    <Tag color="green">Settled</Tag>
                ) : (
                    <Tag color="red" style={{ fontWeight: 600, margin: 0 }}>
                        ₦{dueVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </Tag>
                );
            }
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => {
                const color =
                    status === 'WAIVED'
                        ? 'purple'
                        : status === 'PAID' || status === 'SETTLED'
                          ? 'green'
                          : status === 'PARTIALLY_PAID'
                            ? 'orange'
                            : 'volcano';
                return <Tag color={color}>{status || 'PENDING'}</Tag>;
            }
        }
    ];

    // Columns config for payments ledger table
    const paymentColumns = [
        {
            title: 'Receipt Ref',
            dataIndex: 'receiptNumber',
            key: 'receiptNumber',
            render: (ref: string) => <Text strong>{ref || 'R-Auto'}</Text>
        },
        {
            title: 'Athlete',
            dataIndex: 'player',
            key: 'player',
            render: (player: any) => <Text>{player ? `${player.firstName} ${player.lastName}` : '—'}</Text>
        },
        {
            title: 'Payment Date',
            dataIndex: 'paymentDate',
            key: 'paymentDate'
        },
        {
            title: 'Payment Method',
            dataIndex: 'paymentMethod',
            key: 'paymentMethod'
        },
        {
            title: 'Amount Paid',
            dataIndex: 'amount',
            key: 'amount',
            align: 'right' as const,
            render: (amt: number) => <Text type="success" style={{ fontWeight: 'bold' }}>+₦{Number(amt).toLocaleString()}</Text>
        },
        {
            title: 'Receipt',
            key: 'receipt',
            align: 'center' as const,
            render: (_: any, record: any) => {
                if (!record.receiptUrl) return '—';
                return (
                    <a
                        onClick={() => {
                            const token = getAuthToken();
                            if (!token) return;
                            const url = `${apiClient.defaults.baseURL || 'http://localhost:8080/api/v1'}${record.receiptUrl}?token=${token}`;
                            window.open(url, '_blank');
                        }}
                        style={{ color: '#1890ff', cursor: 'pointer', fontWeight: 500 }}
                    >
                        View & Print
                    </a>
                );
            }
        }
    ];

    return (
        <div className="parent-portal-dashboard-wrapper">
            {/* Header parent info card */}
            <div className="parent-portal-header-banner">
                <Row gutter={[24, 24]} align="middle">
                    <Col xs={24} md={16}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                            <div>
                                <Title level={2} style={{ color: '#fff', margin: 0 }}>
                                    Guardian Portal: {parent.firstName} {parent.lastName}
                                </Title>
                                <Text style={{ color: '#a0a0a0', fontSize: '14px', display: 'block', marginTop: '6px' }}>
                                    Linked Parent Account{parent.email ? ` • Email: ${parent.email}` : ''} • Phone: {parent.phone}
                                </Text>
                            </div>
                            <LogoutButton className="portal-logout-btn" danger={false} />
                        </div>
                    </Col>
                    <Col xs={24} md={8}>
                        <Row gutter={16} justify="end">
                            <Col span={24} style={{ textAlign: 'right' }}>
                                <div className="balance-badge-widget">
                                    <Statistic 
                                        title={
                                            <span style={{ color: '#a0a0a0' }}>
                                                Outstanding Invoices Balance
                                                {outstandingInvoices.length > 0
                                                    ? ` (${outstandingInvoices.length} ${outstandingInvoices.length === 1 ? 'invoice' : 'invoices'})`
                                                    : ''}
                                            </span>
                                        } 
                                        value={outstandingBalance} 
                                        precision={2} 
                                        prefix="₦" 
                                        valueStyle={{ color: outstandingBalance > 0 ? '#ff4d4f' : '#52c41a', fontWeight: 'bold' }} 
                                    />
                                    {(totalDiscountSavings > 0 || totalAdjustmentSavings > 0) && (
                                        <Space direction="vertical" size={4} style={{ marginTop: 6, alignItems: 'flex-end', width: '100%' }}>
                                            {totalDiscountSavings > 0 && (
                                                <Tag color="green" style={{ margin: 0, fontWeight: 500 }}>
                                                    Includes ₦{totalDiscountSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })} tuition discount
                                                </Tag>
                                            )}
                                            {totalAdjustmentSavings > 0 && (
                                                <Tag color="purple" style={{ margin: 0, fontWeight: 500 }}>
                                                    Includes ₦{totalAdjustmentSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })} term adjustment / waiver
                                                </Tag>
                                            )}
                                        </Space>
                                    )}
                                </div>
                            </Col>
                        </Row>
                    </Col>
                </Row>
            </div>

            <Tabs activeKey={activePortalTab} onChange={setActivePortalTab} className="parent-portal-tabs" style={{ marginTop: '24px' }}>
                {/* TAB 1: Linked Athletes tracking */}
                <TabPane tab={<span><UserOutlined /> Roster & Progress</span>} key="athletes">
                    <Card bordered={false} className="portal-switcher-card">
                        <Space style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center' }}>
                            <Text strong>Select Child Profile:</Text>
                            <Select 
                                style={{ width: 220 }} 
                                value={selectedChildId || undefined} 
                                onChange={setSelectedChildId}
                                placeholder="Choose registered athlete"
                            >
                                {children.map((c: any) => (
                                    <Option key={c.id} value={c.id}>
                                        {c.firstName} {c.lastName}{c.centreName ? ` (${c.centreName})` : ''}{c.discounted && Number(c.percentDiscount) > 0 ? ` • ${c.percentDiscount}% off` : ''}
                                    </Option>
                                ))}
                            </Select>
                            <Button type="primary" icon={<UserAddOutlined />} onClick={() => setRegisterOpen(true)}>
                                Register Child
                            </Button>
                        </Space>
                    </Card>

                    {loadingChild ? (
                        <div style={{ textAlign: 'center', padding: '50px 0' }}>
                            <Spin tip="Retrieving child profile data..." />
                        </div>
                    ) : !childDetails ? (
                        <Empty description="No linked athlete details found." />
                    ) : (
                        <Row gutter={[24, 24]} style={{ marginTop: '20px' }}>
                            <Col xs={24} lg={10}>
                                <Card title={`${childDetails.child?.firstName}'s Biometrics & Profile`} className="portal-premium-card">
                                    <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                                        <Avatar src={childDetails.child?.passportUrl} icon={<UserOutlined />} size={80} style={{ border: '2px solid #1890ff' }} />
                                        <Title level={4} style={{ margin: '8px 0 0 0' }}>{childDetails.child?.firstName} {childDetails.child?.lastName}</Title>
                                        <Tag color={childDetails.child?.status === 'ACTIVE' ? 'green' : 'orange'} style={{ marginTop: '4px' }}>
                                            {childDetails.child?.status || 'ACTIVE'}
                                        </Tag>
                                        {childDetails.child?.centreName && (
                                            <Tag color={getCentreTagColor(childDetails.child?.centreCode || childDetails.child?.centreName)} style={{ marginTop: '4px' }}>
                                                {childDetails.child.centreName}
                                            </Tag>
                                        )}
                                        {childDetails.child?.discounted && Number(childDetails.child?.percentDiscount) > 0 && (
                                            <Tag color="green" style={{ marginTop: '4px' }}>
                                                {childDetails.child.percentDiscount}% Tuition Discount
                                            </Tag>
                                        )}
                                    </div>
                                    <Divider />
                                    <Row gutter={[12, 12]} style={{ fontSize: '13px' }}>
                                        <Col span={12}><Text type="secondary">Jersey #:</Text></Col>
                                        <Col span={12}><Text strong>#{childDetails.child?.profile?.preferredJerseyNumber || '—'}</Text></Col>

                                        <Col span={12}><Text type="secondary">Position:</Text></Col>
                                        <Col span={12}><Tag color="blue">{childDetails.child?.profile?.position || 'UNASSIGNED'}</Tag></Col>

                                        <Col span={12}><Text type="secondary">Dominant Foot:</Text></Col>
                                        <Col span={12}><Text>{childDetails.child?.profile?.dominantFoot || '—'}</Text></Col>

                                        <Col span={12}><Text type="secondary">Height Metric:</Text></Col>
                                        <Col span={12}><Text strong>{childDetails.child?.profile?.heightCm ? `${childDetails.child?.profile?.heightCm} cm` : '—'}</Text></Col>

                                        <Col span={12}><Text type="secondary">Weight Metric:</Text></Col>
                                        <Col span={12}><Text strong>{childDetails.child?.profile?.weightKg ? `${childDetails.child?.profile?.weightKg} kg` : '—'}</Text></Col>

                                        <Col span={12}><Text type="secondary">Date of Birth:</Text></Col>
                                        <Col span={12}><Text>{childDetails.child?.dateOfBirth}</Text></Col>

                                        <Col span={12}><Text type="secondary">Tuition Fee Tier:</Text></Col>
                                        <Col span={12}>
                                            {childDetails.child?.discounted && Number(childDetails.child?.percentDiscount) > 0 ? (
                                                <Tag color="green" style={{ fontWeight: 600 }}>
                                                    {childDetails.child.percentDiscount}% Discount Applied
                                                </Tag>
                                            ) : (
                                                <Text>Standard Centre Tuition</Text>
                                            )}
                                        </Col>
                                        
                                        <Col span={12}><Text type="secondary">Missed Sessions:</Text></Col>
                                        <Col span={12}>
                                            <Tag color={childDetails.missedTrainingsCount > 0 ? 'red' : 'green'} style={{ fontWeight: 'bold' }}>
                                                {childDetails.missedTrainingsCount || 0}
                                            </Tag>
                                        </Col>

                                        <Col span={12}><Text type="secondary">Latest Assessment:</Text></Col>
                                        <Col span={12}>
                                            {childDetails.assessments && childDetails.assessments.length > 0 ? (
                                                <Space size={4} wrap>
                                                    <Tag color="blue" style={{ fontWeight: 700, margin: 0 }}>
                                                        {Number(childDetails.assessments[0].overallAverage).toFixed(2)}/5 ({childDetails.assessments[0].performanceBand})
                                                    </Tag>
                                                    <a
                                                        onClick={() => setActivePortalTab('assessments')}
                                                        style={{ fontSize: 12, cursor: 'pointer' }}
                                                    >
                                                        View all
                                                    </a>
                                                </Space>
                                            ) : (
                                                <Text type="secondary">Not evaluated yet</Text>
                                            )}
                                        </Col>
                                    </Row>
                                </Card>
                            </Col>

                            <Col xs={24} lg={14}>
                                <Card title={<span><CalendarOutlined style={{ color: '#1890ff' }} /> Upcoming Training Sessions</span>} className="portal-premium-card" style={{ marginBottom: '24px' }}>
                                    {childDetails.upcomingTrainings?.length === 0 ? (
                                        <Empty description="No training sessions scheduled at this time." image={Empty.PRESENTED_IMAGE_SIMPLE} />
                                    ) : (
                                        <Timeline mode="left">
                                            {childDetails.upcomingTrainings?.map((t: any) => (
                                                <Timeline.Item key={t.id} label={`${t.date}`} color={t.scope === 'ALL_CENTRES' ? 'purple' : 'blue'}>
                                                    <Space size={6} wrap>
                                                        <Text strong>{t.theme}</Text>
                                                        {t.scope === 'ALL_CENTRES' && <Tag color="purple">All Centres (Special)</Tag>}
                                                    </Space>
                                                    <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
                                                        Time: {t.startTime} - {t.endTime}{t.venue ? ` | Venue: ${t.venue}` : ''}
                                                    </div>
                                                </Timeline.Item>
                                            ))}
                                        </Timeline>
                                    )}
                                </Card>

                                <Card title={<span><TrophyOutlined style={{ color: '#fa8c16' }} /> Match Fixtures ({childDetails.child?.profile?.category || 'General'})</span>} className="portal-premium-card">
                                    {childDetails.upcomingMatches?.length === 0 ? (
                                        <Empty description="No upcoming match fixtures." image={Empty.PRESENTED_IMAGE_SIMPLE} />
                                    ) : (
                                        <Timeline mode="left">
                                            {childDetails.upcomingMatches?.map((m: any) => (
                                                <Timeline.Item key={m.id} label={`${m.date}`} color="orange">
                                                    <Text strong>vs. {m.opponentName}</Text>
                                                    <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
                                                        Time: {m.time} | Venue: {m.venue} | Type: {m.type}
                                                    </div>
                                                </Timeline.Item>
                                            ))}
                                        </Timeline>
                                    )}
                                </Card>
                            </Col>

                            <Col xs={24}>
                                <PlayerDevelopmentPanel
                                    development={childDetails.physicalDevelopment || null}
                                    title={`${childDetails.child?.firstName}'s Physical Development (Weight, Height & Speed)`}
                                    emptyDescription="No periodic weight, height, or speed measurements have been recorded for this child yet."
                                />
                            </Col>
                        </Row>
                    )}
                </TabPane>

                {/* TAB 2: Children's Technical Assessment Scores */}
                <TabPane tab={<span><TrophyOutlined /> Assessment Scores ({assessments.length})</span>} key="assessments">
                    <PortalAssessmentsPanel
                        assessments={assessments}
                        title="Children's Technical Assessment Records"
                        showPlayerColumn
                        childrenOptions={children}
                        emptyDescription="No technical assessment scores have been recorded for your child/children yet."
                    />
                </TabPane>

                {/* TAB 3: Financial Account details */}
                <TabPane tab={<span><WalletOutlined /> Invoices & Payments</span>} key="finances">
                    <Row gutter={[24, 24]}>
                        <Col span={24}>
                            <Card
                                title={<span><FileTextOutlined style={{ color: '#1890ff' }} /> {invoiceViewFilter === 'ALL' ? 'All Invoices' : 'Outstanding Invoices'}</span>}
                                extra={
                                    <Radio.Group
                                        size="small"
                                        value={invoiceViewFilter}
                                        onChange={(e) => setInvoiceViewFilter(e.target.value)}
                                        buttonStyle="solid"
                                    >
                                        <Radio.Button value="OUTSTANDING">Outstanding ({outstandingInvoices.length})</Radio.Button>
                                        <Radio.Button value="ALL">All ({invoices.length})</Radio.Button>
                                    </Radio.Group>
                                }
                                className="portal-premium-card"
                                style={{ marginBottom: '24px' }}
                            >
                                {(outstandingDiscountTotal > 0 || outstandingAdjustmentTotal > 0) && (
                                    <Alert
                                        type="success"
                                        showIcon
                                        style={{ marginBottom: 16 }}
                                        message={
                                            <span>
                                                Fee reductions applied — Gross: <strong>₦{outstandingGrossTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                                {outstandingDiscountTotal > 0 && (
                                                    <> − Discount: <strong>₦{outstandingDiscountTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></>
                                                )}
                                                {outstandingAdjustmentTotal > 0 && (
                                                    <> − Term Adjustment: <strong>₦{outstandingAdjustmentTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></>
                                                )}
                                                {' '}→ Net Outstanding: <strong>₦{outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                            </span>
                                        }
                                    />
                                )}
                                <Table 
                                    dataSource={displayedInvoices} 
                                    columns={invoiceColumns} 
                                    rowKey="id" 
                                    scroll={{ x: 'max-content' }}
                                    pagination={{ pageSize: 5 }} 
                                    locale={{
                                        emptyText: (
                                            <Empty
                                                description={
                                                    invoiceViewFilter === 'ALL'
                                                        ? 'No invoices billed to your account yet.'
                                                        : 'No outstanding invoices billed to your account.'
                                                }
                                            />
                                        )
                                    }}
                                />
                            </Card>

                            <Card title={<span><WalletOutlined style={{ color: '#52c41a' }} /> Payment History</span>} className="portal-premium-card">
                                <Table 
                                    dataSource={payments} 
                                    columns={paymentColumns} 
                                    rowKey="id" 
                                    scroll={{ x: 'max-content' }}
                                    pagination={{ pageSize: 5 }}
                                    locale={{ emptyText: <Empty description="No logged payment transactions registered." /> }}
                                />
                            </Card>
                        </Col>
                    </Row>
                </TabPane>
                {/* TAB 4: Parent Testimonials */}
                <TabPane tab={<span><MessageOutlined /> Testimonials</span>} key="testimonials">
                    <ParentTestimonialsTab />
                </TabPane>
            </Tabs>

            <RegisterChildDrawer
                open={registerOpen}
                onClose={() => setRegisterOpen(false)}
                onSuccess={() => { setRegisterOpen(false); setReloadKey((k) => k + 1); }}
            />
        </div>
    );
};
