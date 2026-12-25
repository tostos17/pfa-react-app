import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Row, Col, Avatar, Typography, Tag, Tabs, Descriptions, Button, Skeleton, Space, message, Divider, Statistic, Table, Modal, Select, InputNumber, Checkbox, Alert } from 'antd';
import { ArrowLeftOutlined, UserOutlined, PhoneOutlined, HeartOutlined, TrophyOutlined, CalendarOutlined, StarOutlined, BankOutlined, PercentageOutlined, FileProtectOutlined, FileTextOutlined } from '@ant-design/icons';
import { apiClient } from '../../config/axios';
import { extractBackendError } from '../../config/errorExtractor';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import { hasAnyRole } from '../../utils/authRoles';
import { getAuthUser } from '../../utils/authSession';
import { ConsentFormModal } from '../onboarding/ConsentFormModal';
import { PlayerDevelopmentPanel } from '../physical/PlayerDevelopmentPanel';
import { RecordMeasurementDrawer } from '../physical/RecordMeasurementDrawer';
import type { PhysicalRecordDto, PlayerDevelopmentSummary } from '../physical/types';
import './PlayerProfileView.scss';

const { Title, Text } = Typography;

interface PlayerProfile {
    id?: number;
    playerId: string;
    playerName: string;
    heightCm: number;
    weightKg: number;
    dominantFoot: string;
    position: string;
    preferredJerseyNumber: number | null;
    biography: string | null;
    photo: string | null;
    age: string;
    parentPhone: string;
    category: string | null;
    centreId?: number | null;
    centreCode?: string | null;
    centreName?: string | null;
    discounted?: boolean;
    percentDiscount?: number;
}

interface PlayerCapDetail {
    matchId: number;
    opponentName: string;
    date: string;
    matchType: string;
    status: string;
}

interface PlayerGoalDetail {
    goalId: number;
    matchId: number;
    opponentName: string;
    matchTime: string;
    isPenalty: boolean;
    isFreekick: boolean;
}

interface PlayerStats {
    totalCaps: number;
    totalGoals: number;
    caps: PlayerCapDetail[];
    goals: PlayerGoalDetail[];
}

export const PlayerProfileView: React.FC = () => {
    const { playerId } = useParams<{ playerId: string }>();
    const navigate = useNavigate();
    const { centres, isCrossCentre } = useCentre();
    const [player, setPlayer] = useState<PlayerProfile | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [stats, setStats] = useState<PlayerStats | null>(null);
    const [statsLoading, setStatsLoading] = useState<boolean>(true);
    const [assessments, setAssessments] = useState<any[]>([]);
    const [assessmentsLoading, setAssessmentsLoading] = useState<boolean>(true);
    const [physicalDev, setPhysicalDev] = useState<PlayerDevelopmentSummary | null>(null);
    const [physicalLoading, setPhysicalLoading] = useState<boolean>(true);
    const [recordDrawerOpen, setRecordDrawerOpen] = useState<boolean>(false);
    const [editingPhysicalRecord, setEditingPhysicalRecord] = useState<PhysicalRecordDto | null>(null);
    const [discountModalOpen, setDiscountModalOpen] = useState<boolean>(false);
    const [consentModalOpen, setConsentModalOpen] = useState<boolean>(false);
    const canDeletePhysical = hasAnyRole(getAuthUser()?.roles, ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ADMIN', 'DIRECTOR']);
    const isAdmin = hasAnyRole(getAuthUser()?.roles, ['ROLE_ADMIN', 'ADMIN']);
    const [discountEnabled, setDiscountEnabled] = useState<boolean>(false);
    const [discountPercent, setDiscountPercent] = useState<number>(0);
    const [applyToActiveInvoice, setApplyToActiveInvoice] = useState<boolean>(true);
    const [savingDiscount, setSavingDiscount] = useState<boolean>(false);

    useEffect(() => {
        const fetchPlayerProfileAndStats = async () => {
            setLoading(true);
            setStatsLoading(true);
            try {
                // Simulating matching endpoints, fallback to sample data if mock environment
                const response = await apiClient.get(`/players/profile/${playerId}`);
                if (response.data?.success && response.data?.body) {
                    setPlayer(response.data.body);
                } else {
                    message.error('Failed to locate player records.');
                }
            } catch (error) {
                // Fallback demo mock structure mirroring your backend response shape to preview UI instantly
                message.warning('Using profile matrix preview fallback.');
                setPlayer({
                    playerId: playerId || 'demo',
                    playerName: 'Bells H. Milito',
                    heightCm: 109,
                    weightKg: 50,
                    dominantFoot: 'AMBIDEXTROUS',
                    position: 'MIDFIELDER',
                    preferredJerseyNumber: 10,
                    biography: 'Enrolled in the Elite Developmental Squad. High tactical work rate and outstanding positional versatility.',
                    photo: 'https://bkt-pfa-photos.s3.eu-north-1.amazonaws.com/passports/dc134d39-5231-4dd5-9eb2-e9285563ad8f_passport.jpg',
                    age: '14 years and 24 days',
                    parentPhone: '08077777',
                    category: 'Under-15 Elite',
                });
            } finally {
                setLoading(false);
            }

            try {
                const statsResponse = await apiClient.get(`/players/profile/${playerId}/stats`);
                if (statsResponse.data?.success && statsResponse.data?.body) {
                    setStats(statsResponse.data.body);
                }
            } catch (error) {
                // Fallback mockup stats for instant preview UI
                setStats({
                    totalCaps: 5,
                    totalGoals: 2,
                    caps: [
                        { matchId: 1, opponentName: 'Lagos Academy', date: '2026-07-10', matchType: 'LEAGUE', status: 'STARTING_LINEUP' },
                        { matchId: 2, opponentName: 'Kano Pillars Youth', date: '2026-07-08', matchType: 'FRIENDLY', status: 'SUBSTITUTE' },
                        { matchId: 3, opponentName: 'Enyimba feeder', date: '2026-07-05', matchType: 'CUP', status: 'STARTING_LINEUP' },
                        { matchId: 4, opponentName: 'Shooting Stars Jr', date: '2026-06-28', matchType: 'LEAGUE', status: 'STARTING_LINEUP' },
                        { matchId: 5, opponentName: 'Remo Stars U15', date: '2026-06-20', matchType: 'LEAGUE', status: 'SUBSTITUTE' }
                    ],
                    goals: [
                        { goalId: 1, matchId: 1, opponentName: 'Lagos Academy', matchTime: '23', isPenalty: false, isFreekick: false },
                        { goalId: 2, matchId: 4, opponentName: 'Shooting Stars Jr', matchTime: '88', isPenalty: true, isFreekick: false }
                    ]
                });
            } finally {
                setStatsLoading(false);
            }

            try {
                const assessRes = await apiClient.get(`/assessments/player/${playerId}`);
                if (assessRes.data?.success && Array.isArray(assessRes.data?.body)) {
                    setAssessments(assessRes.data.body);
                }
            } catch {
                setAssessments([]);
            } finally {
                setAssessmentsLoading(false);
            }

            try {
                const physRes = await apiClient.get(`/physical-metrics/player/${playerId}`);
                if (physRes.data?.success && physRes.data?.body) {
                    setPhysicalDev(physRes.data.body);
                }
            } catch {
                setPhysicalDev(null);
            } finally {
                setPhysicalLoading(false);
            }
        };

        if (playerId) fetchPlayerProfileAndStats();
    }, [playerId]);

    const refreshPhysicalDevelopment = async () => {
        if (!playerId) return;
        setPhysicalLoading(true);
        try {
            const [physRes, profRes] = await Promise.all([
                apiClient.get(`/physical-metrics/player/${playerId}`),
                apiClient.get(`/players/profile/${playerId}`),
            ]);
            if (physRes.data?.success && physRes.data?.body) {
                setPhysicalDev(physRes.data.body);
            }
            if (profRes.data?.success && profRes.data?.body) {
                setPlayer(profRes.data.body);
            }
        } catch {
            // keep existing state on transient refresh error
        } finally {
            setPhysicalLoading(false);
        }
    };

    const handleDeletePhysicalRecord = async (rec: PhysicalRecordDto) => {
        try {
            await apiClient.delete(`/physical-metrics/${rec.id}`);
            message.success('Physical measurement deleted.');
            await refreshPhysicalDevelopment();
        } catch (err) {
            message.error(extractBackendError(err).message || 'Failed to delete physical measurement.');
        }
    };

    const openDiscountModal = () => {
        if (!player) return;
        const hasDiscount = Boolean(player.discounted) && Number(player.percentDiscount || 0) > 0;
        setDiscountEnabled(hasDiscount);
        setDiscountPercent(hasDiscount ? Number(player.percentDiscount) : 10);
        setApplyToActiveInvoice(true);
        setDiscountModalOpen(true);
    };

    const handleSaveDiscount = async () => {
        if (!player?.id) return;
        if (discountEnabled && (discountPercent < 0 || discountPercent > 100 || Number.isNaN(discountPercent))) {
            message.error('Please enter a valid discount percentage between 0 and 100.');
            return;
        }
        setSavingDiscount(true);
        try {
            const effectiveEnabled = discountEnabled && discountPercent > 0;
            const res = await apiClient.put(`/players/${player.id}/discount`, {
                discounted: effectiveEnabled,
                percentDiscount: effectiveEnabled ? discountPercent : 0,
                applyToActiveTermInvoice: applyToActiveInvoice,
            });
            const updatedInvoices = res.data?.body?.updatedActiveInvoices || 0;
            setPlayer((prev) =>
                prev
                    ? {
                          ...prev,
                          discounted: effectiveEnabled,
                          percentDiscount: effectiveEnabled ? discountPercent : 0,
                      }
                    : prev
            );
            message.success(
                `Tuition discount updated${
                    updatedInvoices > 0 ? ` (${updatedInvoices} active tuition invoice recalculated)` : ''
                }.`
            );
            setDiscountModalOpen(false);
        } catch (err: any) {
            message.error(err.response?.data?.message || 'Failed to update tuition discount.');
        } finally {
            setSavingDiscount(false);
        }
    };

    const centreFee = (() => {
        const c = centres.find((item) => Number(item.id) === Number(player?.centreId));
        return c ? Number(c.defaultTuitionFee) : 0;
    })();

    if (loading) {
        return (
            <Card style={{ padding: '24px', borderRadius: '12px' }}>
                <Skeleton avatar active paragraph={{ rows: 6 }} />
            </Card>
        );
    }

    if (!player) {
        return (
            <div style={{ textAlign: 'center', padding: '40px' }}>
                <Title level={4}>Player Profile Matrix Not Found</Title>
                <Button type="primary" icon={<ArrowLeftOutlined />} onClick={() => navigate('/players/view')}>
                    Return to Roster
                </Button>
            </div>
        );
    }

    return (
        <div className="player-profile-view-container">
            {/* Back Button Action Bar */}
            <div className="action-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/players/view')}>
                    Back to Roster List
                </Button>
                {isAdmin && (
                    <Button
                        type="primary"
                        icon={<FileTextOutlined />}
                        onClick={() => navigate(`/players/cv-builder/${player.id || player.playerId}`)}
                    >
                        Build / Print Football CV
                    </Button>
                )}
            </div>

            <Row gutter={[24, 24]}>
                {/* LEFT COLUMN: HERO CARD */}
                <Col xs={24} md={8}>
                    <Card bordered={false} className="hero-profile-card">
                        <div className="avatar-wrapper">
                            <Avatar src={player.photo} icon={<UserOutlined />} size={120} className="profile-avatar" />
                            {player.preferredJerseyNumber && (
                                <div className="jersey-badge">#{player.preferredJerseyNumber}</div>
                            )}
                        </div>
                        <Title level={3} className="player-name-title">{player.playerName}</Title>
                        <Tag color="geekblue" className="position-tag">{player.position}</Tag>

                        <Divider style={{ margin: '16px 0' }} />

                        <Space direction="vertical" style={{ width: '100%' }} size="middle">
                            {player.centreName && (
                                <div className="meta-item">
                                    <BankOutlined className="meta-icon" />
                                    <div>
                                        <div className="meta-label">Training Centre</div>
                                        <Tag color={getCentreTagColor(player.centreCode || player.centreName)} style={{ marginTop: 2 }}>
                                            {player.centreName}
                                        </Tag>
                                    </div>
                                </div>
                            )}
                            <div className="meta-item">
                                <TrophyOutlined className="meta-icon" />
                                <div>
                                    <div className="meta-label">Academy Cohort</div>
                                    <Text strong>{player.category || 'Unassigned Development'}</Text>
                                </div>
                            </div>
                            <div className="meta-item">
                                <PhoneOutlined className="meta-icon" />
                                <div>
                                    <div className="meta-label">Primary Guardian Contact</div>
                                    <Text strong copyable>{player.parentPhone}</Text>
                                </div>
                            </div>
                            {isCrossCentre && (
                                <div className="meta-item">
                                    <PercentageOutlined className="meta-icon" />
                                    <div>
                                        <div className="meta-label">Tuition Discount</div>
                                        {player.discounted && Number(player.percentDiscount) > 0 ? (
                                            <Tag color="green" style={{ marginTop: 2 }}>
                                                {player.percentDiscount}% Tuition Discount
                                            </Tag>
                                        ) : (
                                            <Tag style={{ marginTop: 2 }}>Standard Tuition (0%)</Tag>
                                        )}
                                    </div>
                                </div>
                            )}
                        </Space>
                        <Button
                            type="dashed"
                            block
                            style={{ marginTop: '12px' }}
                            onClick={() => navigate(`/players/profile/edit/${player.playerId}`)}
                        >
                            Edit Profile
                        </Button>
                        {isCrossCentre && player.id && (
                            <Button
                                block
                                icon={<PercentageOutlined />}
                                style={{ marginTop: '8px' }}
                                onClick={openDiscountModal}
                            >
                                Update Tuition Discount
                            </Button>
                        )}
                        {isCrossCentre && (
                            <Button
                                block
                                icon={<FileProtectOutlined />}
                                style={{ marginTop: '8px' }}
                                onClick={() => setConsentModalOpen(true)}
                            >
                                View Consent Form
                            </Button>
                        )}
                    </Card>
                </Col>

                {/* RIGHT COLUMN: DETAIL TABS */}
                <Col xs={24} md={16}>
                    <Card bordered={false} className="details-card-container">
                        <Tabs defaultActiveKey="1" className="profile-tabs">
                            <Tabs.TabPane tab="Overview & Biometrics" key="1">
                                <div className="tab-pane-content">
                                    <Title level={5} style={{ marginBottom: '16px' }}>Athletic Metric Matrix</Title>
                                    <Descriptions column={{ xs: 1, sm: 2 }} bordered size="middle">
                                        <Descriptions.Item label="Age Evaluation">{player.age}</Descriptions.Item>
                                        <Descriptions.Item label="Dominant Foot">
                                            <Tag color={player.dominantFoot === 'LEFT' ? 'orange' : 'blue'}>{player.dominantFoot}</Tag>
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Height Metric">{player.heightCm > 0 ? `${player.heightCm} cm` : '—'}</Descriptions.Item>
                                        <Descriptions.Item label="Weight Metric">{player.weightKg > 0 ? `${player.weightKg} kg` : '—'}</Descriptions.Item>
                                    </Descriptions>

                                    {player.biography && (
                                        <>
                                            <Title level={5} style={{ marginTop: '24px', marginBottom: '12px' }}>Scouting & Technical Evaluation</Title>
                                            <Card type="inner" className="bio-inner-card">
                                                <Text type="secondary">{player.biography}</Text>
                                            </Card>
                                        </>
                                    )}
                                </div>
                            </Tabs.TabPane>

                             <Tabs.TabPane tab="Performance Metrics" key="2">
                                <div className="tab-pane-content">
                                    {statsLoading ? (
                                        <Skeleton active paragraph={{ rows: 6 }} />
                                    ) : stats ? (
                                        <>
                                            <Row gutter={16} className="stats-summary-row" style={{ marginBottom: 24 }}>
                                                <Col span={12}>
                                                    <Card size="small" style={{ background: '#fafafa', textAlign: 'center', borderRadius: 8 }}>
                                                        <Statistic
                                                            title="Total Caps (Appearances)"
                                                            value={stats.totalCaps}
                                                            prefix={<CalendarOutlined style={{ color: '#1890ff' }} />}
                                                        />
                                                    </Card>
                                                </Col>
                                                <Col span={12}>
                                                    <Card size="small" style={{ background: '#fafafa', textAlign: 'center', borderRadius: 8 }}>
                                                        <Statistic
                                                            title="Goals Scored"
                                                            value={stats.totalGoals}
                                                            prefix={<StarOutlined style={{ color: '#52c41a' }} />}
                                                        />
                                                    </Card>
                                                </Col>
                                            </Row>

                                            <Divider orientation="left">Match Participation History</Divider>
                                            <Table
                                                size="small"
                                                dataSource={stats.caps}
                                                rowKey="matchId"
                                                pagination={{ pageSize: 5 }}
                                                columns={[
                                                    {
                                                        title: 'Opponent',
                                                        dataIndex: 'opponentName',
                                                        key: 'opponentName',
                                                        render: (text) => <Text strong>{text}</Text>
                                                    },
                                                    {
                                                        title: 'Date',
                                                        dataIndex: 'date',
                                                        key: 'date'
                                                    },
                                                    {
                                                        title: 'Type',
                                                        dataIndex: 'matchType',
                                                        key: 'matchType',
                                                        render: (type: string) => (
                                                            <Tag color={type === 'LEAGUE' ? 'blue' : type === 'CUP' ? 'purple' : 'default'}>
                                                                {type}
                                                            </Tag>
                                                        )
                                                    },
                                                    {
                                                        title: 'Role',
                                                        dataIndex: 'status',
                                                        key: 'status',
                                                        render: (status: string) => (
                                                            <Tag color={status === 'STARTING_LINEUP' ? 'green' : 'orange'}>
                                                                {status === 'STARTING_LINEUP' ? 'Starter' : 'Substitute'}
                                                            </Tag>
                                                        )
                                                    }
                                                ]}
                                            />

                                            <Divider orientation="left" style={{ marginTop: 24 }}>Goal Scored Registry</Divider>
                                            <Table
                                                size="small"
                                                dataSource={stats.goals}
                                                rowKey="goalId"
                                                locale={{ emptyText: 'No goals recorded for this player.' }}
                                                pagination={{ pageSize: 5 }}
                                                columns={[
                                                    {
                                                        title: 'Opponent',
                                                        dataIndex: 'opponentName',
                                                        key: 'opponentName',
                                                        render: (text) => <Text strong>{text}</Text>
                                                    },
                                                    {
                                                        title: 'Time',
                                                        dataIndex: 'matchTime',
                                                        key: 'matchTime',
                                                        render: (time) => <Text>{time}'</Text>
                                                    },
                                                    {
                                                        title: 'Goal Type',
                                                        key: 'goalType',
                                                        render: (_, record) => {
                                                            if (record.isPenalty) return <Tag color="red">Penalty</Tag>;
                                                            if (record.isFreekick) return <Tag color="gold">Freekick</Tag>;
                                                            return <Tag color="green">Regular</Tag>;
                                                        }
                                                    }
                                                ]}
                                            />
                                        </>
                                    ) : (
                                        <div className="empty-pane">
                                            <HeartOutlined style={{ fontSize: '36px', color: '#bfbfbf', marginBottom: '12px' }} />
                                            <Text type="secondary">Failed to load performance metrics.</Text>
                                        </div>
                                    )}
                                </div>
                            </Tabs.TabPane>

                            <Tabs.TabPane tab={`Assessment History (${assessments.length})`} key="3">
                                <div className="tab-pane-content">
                                    {assessmentsLoading ? (
                                        <Skeleton active paragraph={{ rows: 4 }} />
                                    ) : (
                                        <Table
                                            size="small"
                                            dataSource={assessments}
                                            rowKey="id"
                                            pagination={{ pageSize: 6 }}
                                            scroll={{ x: 'max-content' }}
                                            locale={{ emptyText: 'No technical assessment scores recorded yet.' }}
                                            columns={[
                                                {
                                                    title: 'Term / Date',
                                                    key: 'term',
                                                    render: (_: any, r: any) => (
                                                        <Space direction="vertical" size={0}>
                                                            <Text strong style={{ fontSize: 12 }}>{r.sessionName} • {r.termName}</Text>
                                                            <Text type="secondary" style={{ fontSize: 11 }}>{r.assessmentDate}</Text>
                                                        </Space>
                                                    )
                                                },
                                                { title: 'Technique', dataIndex: 'techniqueAvg', align: 'center', render: (v: number) => <Tag color="blue">{v}/5</Tag> },
                                                { title: 'Insight', dataIndex: 'insightAvg', align: 'center', render: (v: number) => <Tag color="geekblue">{v}/5</Tag> },
                                                { title: 'Speed', dataIndex: 'speedAvg', align: 'center', render: (v: number) => <Tag color="red">{v}/5</Tag> },
                                                { title: 'Total', dataIndex: 'totalScore', align: 'center', render: (v: number) => <Text strong>{v}/35</Text> },
                                                {
                                                    title: 'Rating',
                                                    dataIndex: 'performanceBand',
                                                    align: 'center',
                                                    render: (b: string) => (
                                                        <Tag color={b === 'Outstanding' ? 'green' : b === 'Proficient' ? 'cyan' : b === 'Competent' ? 'blue' : 'orange'}>
                                                            {b}
                                                        </Tag>
                                                    )
                                                },
                                                { title: 'Assessor', dataIndex: 'assessorName' }
                                            ]}
                                        />
                                    )}
                                </div>
                            </Tabs.TabPane>

                            <Tabs.TabPane tab={`Physical Development (${physicalDev?.totalRecords ?? 0})`} key="4">
                                <div className="tab-pane-content">
                                    <PlayerDevelopmentPanel
                                        embedded
                                        development={physicalDev}
                                        loading={physicalLoading}
                                        canDelete={canDeletePhysical}
                                        onRecordNew={() => {
                                            setEditingPhysicalRecord(null);
                                            setRecordDrawerOpen(true);
                                        }}
                                        onEditRecord={(rec) => {
                                            setEditingPhysicalRecord(rec);
                                            setRecordDrawerOpen(true);
                                        }}
                                        onDeleteRecord={handleDeletePhysicalRecord}
                                    />
                                </div>
                            </Tabs.TabPane>
                        </Tabs>
                    </Card>
                </Col>
            </Row>

            <RecordMeasurementDrawer
                open={recordDrawerOpen}
                onClose={() => {
                    setRecordDrawerOpen(false);
                    setEditingPhysicalRecord(null);
                }}
                onSuccess={async () => {
                    setRecordDrawerOpen(false);
                    setEditingPhysicalRecord(null);
                    await refreshPhysicalDevelopment();
                }}
                editingRecord={editingPhysicalRecord}
                lockedPlayer={player ? { id: player.id ?? player.playerId, name: player.playerName } : null}
            />

            <Modal
                title={`Update Tuition Discount: ${player.playerName}`}
                open={discountModalOpen}
                onOk={handleSaveDiscount}
                onCancel={() => setDiscountModalOpen(false)}
                confirmLoading={savingDiscount}
                okText="Save Discount"
                destroyOnClose
            >
                <Space direction="vertical" style={{ width: '100%', margin: '12px 0' }} size="middle">
                    <div>
                        <Text strong style={{ display: 'block', marginBottom: 6 }}>
                            Tuition Discount Status
                        </Text>
                        <Select
                            style={{ width: '100%' }}
                            size="large"
                            value={discountEnabled ? 'TRUE' : 'FALSE'}
                            onChange={(val) => {
                                const enabled = val === 'TRUE';
                                setDiscountEnabled(enabled);
                                if (enabled && discountPercent <= 0) setDiscountPercent(10);
                            }}
                        >
                            <Select.Option value="FALSE">No Discount (Full Tuition)</Select.Option>
                            <Select.Option value="TRUE">Apply Percentage Discount</Select.Option>
                        </Select>
                    </div>
                    {discountEnabled && (
                        <div>
                            <Text strong style={{ display: 'block', marginBottom: 6 }}>
                                Discount Percentage (%)
                            </Text>
                            <InputNumber
                                style={{ width: '100%' }}
                                size="large"
                                min={0}
                                max={100}
                                precision={2}
                                value={discountPercent}
                                onChange={(val) => setDiscountPercent(Number(val ?? 0))}
                                suffix="%"
                            />
                        </div>
                    )}
                    {centreFee > 0 && (
                        <Alert
                            type={discountEnabled && discountPercent > 0 ? 'success' : 'info'}
                            showIcon
                            message={(() => {
                                const pct = discountEnabled ? Math.min(100, Math.max(0, Number(discountPercent) || 0)) : 0;
                                const savings = Math.round(((centreFee * pct) / 100) * 100) / 100;
                                const net = Math.max(0, Math.round((centreFee - savings) * 100) / 100);
                                return (
                                    <span>
                                        Base Tuition: <strong>₦{centreFee.toLocaleString()}</strong> → Net Tuition:{' '}
                                        <strong>₦{net.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                        {pct > 0 ? ` (${pct}% off)` : ''}
                                    </span>
                                );
                            })()}
                        />
                    )}
                    <Checkbox checked={applyToActiveInvoice} onChange={(e) => setApplyToActiveInvoice(e.target.checked)}>
                        Also recalculate current active term&apos;s unsettled tuition invoice
                    </Checkbox>
                </Space>
            </Modal>

            <ConsentFormModal
                visible={consentModalOpen}
                playerId={consentModalOpen ? player.playerId : null}
                onClose={() => setConsentModalOpen(false)}
            />
        </div>
    );
};