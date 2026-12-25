import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  AimOutlined,
  BarChartOutlined,
  BankOutlined,
  FireOutlined,
  ReloadOutlined,
  RiseOutlined,
  SafetyOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { extractBackendError } from '../../config/errorExtractor';
import { getCentreTagColor } from '../../context/CentreContext';
import {
  fetchTeamPerformanceOverview,
  type TeamPerformanceOverview,
} from './teamPerformanceApi';
import './TeamPerformancePage.scss';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const formatSubMetricLabel = (key: string): string => {
  const map: Record<string, string> = {
    ballControl: 'Ball Control',
    passing: 'Passing',
    scanning: 'Scanning',
    decision: 'Decision Making',
    positionalPlay: 'Positional Play',
    sprint: 'Sprint',
    agility: 'Agility',
  };
  return map[key] || key;
};

const renderDeltaTag = (delta: number | undefined | null) => {
  if (delta === undefined || delta === null) return null;
  if (delta > 0) return <Tag color="success">+{delta.toFixed(2)} vs prev term</Tag>;
  if (delta < 0) return <Tag color="error">{delta.toFixed(2)} vs prev term</Tag>;
  return <Tag color="default">0.00 vs prev term</Tag>;
};

export const TeamPerformancePage: React.FC = () => {
  const [scopeMode, setScopeMode] = useState<'TERM' | 'SESSION' | 'CUSTOM' | 'ALL'>('TERM');
  const [termId, setTermId] = useState<number | undefined>(undefined);
  const [sessionId, setSessionId] = useState<number | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [centreId, setCentreId] = useState<number | undefined>(undefined);
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [matchType, setMatchType] = useState<string>('ALL');
  const [refreshTick, setRefreshTick] = useState<number>(0);

  const dateFrom = scopeMode === 'CUSTOM' && dateRange?.[0] ? dateRange[0].format('YYYY-MM-DD') : undefined;
  const dateTo = scopeMode === 'CUSTOM' && dateRange?.[1] ? dateRange[1].format('YYYY-MM-DD') : undefined;

  const requestKey = [
    scopeMode,
    termId ?? '',
    sessionId ?? '',
    dateFrom ?? '',
    dateTo ?? '',
    centreId ?? '',
    categoryId ?? '',
    matchType,
    refreshTick,
  ].join('|');

  const [loadState, setLoadState] = useState<{
    requestKey: string;
    data: TeamPerformanceOverview | null;
  }>({ requestKey: '', data: null });

  useEffect(() => {
    let cancelled = false;
    fetchTeamPerformanceOverview({
      allTime: scopeMode === 'ALL',
      termId: scopeMode === 'TERM' ? termId : undefined,
      sessionId: scopeMode === 'SESSION' ? sessionId : undefined,
      dateFrom,
      dateTo,
      centreId,
      categoryId,
      matchType,
    })
      .then((res) => {
        if (!cancelled) {
          setLoadState({ requestKey, data: res });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          message.error(extractBackendError(err).message || 'Failed to load team performance metrics.');
          setLoadState((prev) => ({ ...prev, requestKey }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, scopeMode, termId, sessionId, dateFrom, dateTo, centreId, categoryId, matchType]);

  const loading = loadState.requestKey !== requestKey;
  const data = loadState.data;

  const splitRows = data
    ? [
        { key: 'Competitive', ...data.matchResults.splits.competitive },
        { key: 'Friendly', ...data.matchResults.splits.friendly },
        { key: 'Home Ground', ...data.matchResults.splits.home },
        { key: 'Away Fixture', ...data.matchResults.splits.away },
      ]
    : [];

  return (
    <div className="team-performance-page">
      <div className="tp-header">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            <BarChartOutlined style={{ marginRight: 10, color: '#0a2240' }} />
            Team Performance &amp; Academy Insights
          </Title>
          <Text type="secondary">
            Executive management dashboard covering match results, tactical efficiency, player development, training readiness, squad rotation, and centre scorecards.
          </Text>
        </div>
        <Space wrap>
          {data?.meta.scopeLabel && <Tag color="geekblue" style={{ padding: '4px 10px', fontWeight: 600 }}>{data.meta.scopeLabel}</Tag>}
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => setRefreshTick((prev) => prev + 1)}
          >
            Refresh
          </Button>
        </Space>
      </div>

      {/* Filter Bar */}
      <Card className="tp-card" style={{ marginBottom: 18 }}>
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} lg={7}>
            <Segmented
              block
              value={scopeMode}
              onChange={(val) => setScopeMode(val as 'TERM' | 'SESSION' | 'CUSTOM' | 'ALL')}
              options={[
                { label: 'Term', value: 'TERM' },
                { label: 'Session', value: 'SESSION' },
                { label: 'Custom', value: 'CUSTOM' },
                { label: 'All Time', value: 'ALL' },
              ]}
            />
          </Col>

          {scopeMode === 'TERM' && (
            <Col xs={24} sm={12} lg={5}>
              <Select
                allowClear
                style={{ width: '100%' }}
                placeholder="Active Term (default)"
                value={termId ?? data?.meta.termId ?? undefined}
                onChange={(val) => setTermId(val)}
                options={(data?.meta.filters.terms || []).map((t) => ({
                  label: `${t.name}${t.sessionName ? ` (${t.sessionName})` : ''}${t.isCurrentActive ? ' ★' : ''}`,
                  value: t.id,
                }))}
              />
            </Col>
          )}

          {scopeMode === 'SESSION' && (
            <Col xs={24} sm={12} lg={5}>
              <Select
                allowClear
                style={{ width: '100%' }}
                placeholder="Select Session"
                value={sessionId}
                onChange={(val) => setSessionId(val)}
                options={(data?.meta.filters.sessions || []).map((s) => ({
                  label: `${s.name}${s.isCurrentActive ? ' ★' : ''}`,
                  value: s.id,
                }))}
              />
            </Col>
          )}

          {scopeMode === 'CUSTOM' && (
            <Col xs={24} sm={12} lg={5}>
              <RangePicker
                style={{ width: '100%' }}
                value={dateRange}
                onChange={(vals) => setDateRange(vals as [Dayjs | null, Dayjs | null] | null)}
              />
            </Col>
          )}

          <Col xs={12} sm={8} lg={4}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="All Centres"
              value={centreId}
              onChange={(val) => setCentreId(val)}
              options={(data?.meta.filters.centres || []).map((c) => ({
                label: c.name,
                value: c.id,
              }))}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="All Categories"
              value={categoryId}
              onChange={(val) => setCategoryId(val)}
              options={(data?.meta.filters.categories || []).map((c) => ({
                label: c.name,
                value: c.id,
              }))}
            />
          </Col>
          <Col xs={24} sm={8} lg={4}>
            <Select
              style={{ width: '100%' }}
              value={matchType}
              onChange={(val) => setMatchType(val)}
              options={[
                { label: 'All Matches', value: 'ALL' },
                { label: 'Competitive Only', value: 'COMPETITIVE' },
                { label: 'Friendly Only', value: 'FRIENDLY' },
              ]}
            />
          </Col>
        </Row>
      </Card>

      <Spin spinning={loading}>
        {!data ? (
          <Card className="tp-card">
            <Empty description="No performance data available for the selected filters." />
          </Card>
        ) : (
          <>
            {/* Executive KPI Strip */}
            <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
              <Col xs={12} md={8} xl={4}>
                <Card className="tp-kpi-card">
                  <Statistic
                    title="Win Rate"
                    value={data.matchResults.winRate}
                    suffix="%"
                    prefix={<TrophyOutlined style={{ color: '#0a2240' }} />}
                  />
                  <Text type="secondary" className="tp-kpi-sub">
                    {data.matchResults.wins}W-{data.matchResults.draws}D-{data.matchResults.losses}L ({data.matchResults.ppg} PPG)
                  </Text>
                </Card>
              </Col>
              <Col xs={12} md={8} xl={4}>
                <Card className="tp-kpi-card tp-kpi-crimson">
                  <Statistic
                    title="Goals (GF / GA)"
                    value={`${data.matchResults.goalsFor} / ${data.matchResults.goalsAgainst}`}
                    prefix={<FireOutlined style={{ color: '#e62b1e' }} />}
                  />
                  <Text type="secondary" className="tp-kpi-sub">
                    GD: {data.matchResults.goalDifference >= 0 ? `+${data.matchResults.goalDifference}` : data.matchResults.goalDifference} • {data.matchResults.avgGoalsFor}/gm
                  </Text>
                </Card>
              </Col>
              <Col xs={12} md={8} xl={4}>
                <Card className="tp-kpi-card tp-kpi-green">
                  <Statistic
                    title="Clean Sheets"
                    value={data.matchResults.cleanSheetRate}
                    suffix="%"
                    prefix={<SafetyOutlined style={{ color: '#16a34a' }} />}
                  />
                  <Text type="secondary" className="tp-kpi-sub">
                    {data.matchResults.cleanSheets} of {data.matchResults.played} matches
                  </Text>
                </Card>
              </Col>
              <Col xs={12} md={8} xl={4}>
                <Card className="tp-kpi-card tp-kpi-blue">
                  <Statistic
                    title="Player Attendance"
                    value={data.training.playerAttendance.attendanceRate}
                    suffix="%"
                    prefix={<TeamOutlined style={{ color: '#2563eb' }} />}
                  />
                  <Text type="secondary" className="tp-kpi-sub">
                    Coaches: {data.training.coachAttendance.attendanceRate}% • Injury: {data.training.playerAttendance.injuryRate}%
                  </Text>
                </Card>
              </Col>
              <Col xs={12} md={8} xl={4}>
                <Card className="tp-kpi-card tp-kpi-amber">
                  <Statistic
                    title="Avg Assessment"
                    value={data.development.assessments.currentTerm?.overallAvg ?? '—'}
                    suffix={data.development.assessments.currentTerm ? '/5' : ''}
                    prefix={<RiseOutlined style={{ color: '#d97706' }} />}
                  />
                  <Text type="secondary" className="tp-kpi-sub">
                    Coverage: {data.development.assessments.coverageRate}% ({data.development.assessments.evaluatedPlayersCount}/{data.development.assessments.activeRosterCount})
                  </Text>
                </Card>
              </Col>
              <Col xs={12} md={8} xl={4}>
                <Card className="tp-kpi-card tp-kpi-purple">
                  <Statistic
                    title="Squad Utilization"
                    value={data.squadRotation.utilizationRate}
                    suffix="%"
                    prefix={<ThunderboltOutlined style={{ color: '#7c3aed' }} />}
                  />
                  <Text type="secondary" className="tp-kpi-sub">
                    {data.squadRotation.playersWithCapsCount}/{data.squadRotation.activeRosterCount} active capped
                  </Text>
                </Card>
              </Col>
            </Row>

            {/* 4-Tab Detailed Management Dashboard */}
            <Tabs
              defaultActiveKey="overview"
              items={[
                {
                  key: 'overview',
                  label: '1. Overview & Form',
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      {/* Recent Form & Streaks */}
                      <Row gutter={[16, 16]}>
                        <Col xs={24} lg={15}>
                          <Card className="tp-card" title="Recent Match Form (Latest 10)">
                            {data.matchResults.recentForm.length === 0 ? (
                              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No completed matches in this period." />
                            ) : (
                              <>
                                <div className="tp-form-strip">
                                  {data.matchResults.recentForm.map((m) => (
                                    <Tooltip
                                      key={m.id}
                                      title={`${m.date}: PFA ${m.pfaScore} - ${m.oppScore} ${m.opponentName} (${m.matchType}${m.centreName ? ` • ${m.centreName}` : ''})`}
                                    >
                                      <div className={`tp-form-pill result-${m.result.toLowerCase()}`}>
                                        <span className="pill-res">{m.result}</span>
                                        <span className="pill-score">
                                          {m.pfaScore}-{m.oppScore}
                                        </span>
                                      </div>
                                    </Tooltip>
                                  ))}
                                </div>
                                <Table
                                  style={{ marginTop: 14 }}
                                  size="small"
                                  rowKey="id"
                                  pagination={false}
                                  dataSource={data.matchResults.recentForm.slice(0, 6)}
                                  columns={[
                                    { title: 'Date', dataIndex: 'date', width: 105 },
                                    { title: 'Opponent', dataIndex: 'opponentName' },
                                    {
                                      title: 'Squad / Centre',
                                      render: (_, r) => (
                                        <Space size={4} wrap>
                                          {r.categoryName && <Tag>{r.categoryName}</Tag>}
                                          {r.centreName && <Tag color="blue">{r.centreName}</Tag>}
                                        </Space>
                                      ),
                                    },
                                    {
                                      title: 'Score',
                                      align: 'center',
                                      render: (_, r) => (
                                        <Text strong>
                                          {r.pfaScore} – {r.oppScore}
                                          {r.isPenaltyShootout ? ` (${r.pfaPenalties}-${r.oppPenalties}p)` : ''}
                                        </Text>
                                      ),
                                    },
                                    {
                                      title: 'Result',
                                      align: 'center',
                                      render: (_, r) => (
                                        <Tag color={r.result === 'W' ? 'success' : r.result === 'D' ? 'warning' : 'error'}>
                                          {r.result === 'W' ? 'WIN' : r.result === 'D' ? 'DRAW' : 'LOSS'}
                                        </Tag>
                                      ),
                                    },
                                  ]}
                                />
                              </>
                            )}
                          </Card>
                        </Col>

                        <Col xs={24} lg={9}>
                          <Card className="tp-card" title="Streaks & Match Splits">
                            <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
                              <Col span={8}>
                                <Statistic
                                  title="Current Streak"
                                  value={
                                    data.matchResults.currentStreak.type
                                      ? `${data.matchResults.currentStreak.count}${data.matchResults.currentStreak.type}`
                                      : '—'
                                  }
                                />
                              </Col>
                              <Col span={8}>
                                <Statistic title="Unbeaten Run" value={data.matchResults.unbeatenStreak} />
                              </Col>
                              <Col span={8}>
                                <Statistic title="Best Win Run" value={data.matchResults.longestWinStreak} />
                              </Col>
                            </Row>

                            <Table
                              size="small"
                              rowKey="key"
                              pagination={false}
                              dataSource={splitRows}
                              columns={[
                                { title: 'Split', dataIndex: 'key', render: (v: string) => <Text strong>{v}</Text> },
                                { title: 'P', dataIndex: 'played', align: 'center' },
                                {
                                  title: 'W-D-L',
                                  align: 'center',
                                  render: (_, r) => `${r.wins}-${r.draws}-${r.losses}`,
                                },
                                {
                                  title: 'GF:GA',
                                  align: 'center',
                                  render: (_, r) => `${r.goalsFor}:${r.goalsAgainst}`,
                                },
                                {
                                  title: 'Win %',
                                  dataIndex: 'winRate',
                                  align: 'right',
                                  render: (v: number) => `${v}%`,
                                },
                              ]}
                            />

                            {data.matchResults.penaltyShootouts.total > 0 && (
                              <div style={{ marginTop: 12 }}>
                                <Tag color="purple">
                                  Penalty Shootouts: {data.matchResults.penaltyShootouts.won}W – {data.matchResults.penaltyShootouts.lost}L
                                </Tag>
                              </div>
                            )}
                          </Card>
                        </Col>
                      </Row>

                      {/* By Category & Opponent H2H */}
                      <Row gutter={[16, 16]}>
                        <Col xs={24} lg={10}>
                          <Card className="tp-card" title="Performance by Squad Category">
                            <Table
                              size="small"
                              rowKey="categoryName"
                              pagination={false}
                              dataSource={data.matchResults.byCategory}
                              locale={{ emptyText: 'No category match records yet.' }}
                              columns={[
                                { title: 'Category', dataIndex: 'categoryName', render: (v: string) => <Tag color="geekblue">{v}</Tag> },
                                { title: 'P', dataIndex: 'played', align: 'center' },
                                { title: 'W-D-L', align: 'center', render: (_, r) => `${r.wins}-${r.draws}-${r.losses}` },
                                { title: 'GF:GA', align: 'center', render: (_, r) => `${r.goalsFor}:${r.goalsAgainst}` },
                                { title: 'Win %', dataIndex: 'winRate', align: 'right', render: (v: number) => `${v}%` },
                              ]}
                            />
                          </Card>
                        </Col>
                        <Col xs={24} lg={14}>
                          <Card className="tp-card" title="Opponent Head-to-Head Matrix">
                            <Table
                              size="small"
                              rowKey="opponentName"
                              pagination={{ pageSize: 6 }}
                              dataSource={data.matchResults.opponentsH2H}
                              locale={{ emptyText: 'No opponent records yet.' }}
                              columns={[
                                { title: 'Opponent', dataIndex: 'opponentName', render: (v: string) => <Text strong>{v}</Text> },
                                { title: 'P', dataIndex: 'played', align: 'center' },
                                { title: 'W-D-L', align: 'center', render: (_, r) => `${r.wins}-${r.draws}-${r.losses}` },
                                { title: 'GF:GA', align: 'center', render: (_, r) => `${r.goalsFor}:${r.goalsAgainst}` },
                                {
                                  title: 'GD',
                                  dataIndex: 'goalDiff',
                                  align: 'center',
                                  render: (v: number) => (
                                    <Tag color={v > 0 ? 'success' : v < 0 ? 'error' : 'default'}>
                                      {v > 0 ? `+${v}` : v}
                                    </Tag>
                                  ),
                                },
                                { title: 'Win %', dataIndex: 'winRate', align: 'right', render: (v: number) => `${v}%` },
                                { title: 'Last Played', dataIndex: 'lastPlayed', width: 105 },
                              ]}
                            />
                          </Card>
                        </Col>
                      </Row>
                    </Space>
                  ),
                },
                {
                  key: 'tactical',
                  label: '2. Tactical & Match Analytics',
                  children: (
                    <Row gutter={[16, 16]}>
                      <Col xs={24} md={12} lg={8}>
                        <Card
                          className="tp-card"
                          title={
                            <Space size={6}>
                              <AimOutlined style={{ color: '#e62b1e' }} />
                              <span>Attacking &amp; Finishing</span>
                            </Space>
                          }
                        >
                          <div className="tp-kv"><span>Shots on Target (For / Against)</span><strong>{data.tactical.finishing.shotsOnTargetFor} / {data.tactical.finishing.shotsOnTargetAgainst}</strong></div>
                          <div className="tp-kv"><span>Shot Conversion Rate</span><strong>{data.tactical.finishing.shotConversionRate}%</strong></div>
                          <div className="tp-kv"><span>Big Chances Missed (For / Against)</span><strong>{data.tactical.finishing.missedChancesFor} / {data.tactical.finishing.missedChancesAgainst}</strong></div>
                          <div className="tp-kv"><span>Penalties (Scored / Missed)</span><strong>{data.tactical.finishing.penaltiesScored} / {data.tactical.finishing.penaltiesMissed} ({data.tactical.finishing.penaltyConversionRate}%)</strong></div>
                          <div className="tp-kv"><span>Failed to Score Rate</span><strong>{data.matchResults.failedToScoreRate}%</strong></div>
                        </Card>
                      </Col>

                      <Col xs={24} md={12} lg={8}>
                        <Card className="tp-card" title="Set Pieces &amp; Goal Sources">
                          <div className="tp-kv"><span>Corners (For / Against)</span><strong>{data.tactical.setPieces.cornersFor} / {data.tactical.setPieces.cornersAgainst}</strong></div>
                          <div className="tp-kv"><span>Freekicks (For / Against)</span><strong>{data.tactical.setPieces.freekicksFor} / {data.tactical.setPieces.freekicksAgainst}</strong></div>
                          <div className="tp-kv"><span>Dangerous Freekicks (For / Agst)</span><strong>{data.tactical.setPieces.dangerousFreekicksFor} / {data.tactical.setPieces.dangerousFreekicksAgainst}</strong></div>
                          <div className="tp-kv"><span>Open Play / FK / Penalty Goals</span><strong>{data.tactical.setPieces.openPlayGoals} / {data.tactical.setPieces.freekickGoals} / {data.tactical.setPieces.penaltyGoals}</strong></div>
                          <div className="tp-kv"><span>Set-Piece Share of Goals</span><strong>{data.tactical.setPieces.setPieceGoalShare}%</strong></div>
                        </Card>
                      </Col>

                      <Col xs={24} md={12} lg={8}>
                        <Card className="tp-card" title="Goalkeeping &amp; Defense">
                          <div className="tp-kv"><span>Goalkeeper Saves (PFA / Opp)</span><strong>{data.tactical.goalkeeping.savesFor} / {data.tactical.goalkeeping.savesAgainst}</strong></div>
                          <div className="tp-kv"><span>Saves per Match</span><strong>{data.tactical.goalkeeping.savesPerMatch}</strong></div>
                          <div className="tp-kv"><span>Save Percentage</span><strong>{data.tactical.goalkeeping.savePercentage}%</strong></div>
                          <div className="tp-kv"><span>Shots Faced per Match</span><strong>{data.tactical.goalkeeping.shotsOnTargetFacedPerMatch}</strong></div>
                          <div className="tp-kv"><span>Own Goals Conceded</span><strong>{data.tactical.setPieces.ownGoalsConceded}</strong></div>
                        </Card>
                      </Col>

                      <Col xs={24} md={12} lg={8}>
                        <Card className="tp-card" title="1st Half vs. 2nd Half Scoring">
                          <div className="tp-kv"><span>PFA Goals (1st Half / 2nd Half)</span><strong>{data.tactical.scoringTiming.firstHalfGoalsFor} / {data.tactical.scoringTiming.secondHalfGoalsFor}</strong></div>
                          <div className="tp-kv"><span>Goals Conceded (1st / 2nd Half)</span><strong>{data.tactical.scoringTiming.firstHalfGoalsAgainst} / {data.tactical.scoringTiming.secondHalfGoalsAgainst}</strong></div>
                          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
                            Highlights slow starts or second-half fitness drop-offs across fixtures.
                          </Text>
                        </Card>
                      </Col>

                      <Col xs={24} md={12} lg={8}>
                        <Card className="tp-card" title="Team Play &amp; Goal Spread">
                          <div className="tp-kv"><span>Assisted vs. Solo Goals</span><strong>{data.tactical.teamPlay.assistedGoals} / {data.tactical.teamPlay.unassistedGoals}</strong></div>
                          <div className="tp-kv"><span>Assist Share</span><strong>{data.tactical.teamPlay.assistShare}%</strong></div>
                          <div className="tp-kv"><span>Unique Goalscorers</span><strong>{data.tactical.teamPlay.uniqueGoalscorers}</strong></div>
                          <div className="tp-kv"><span>Top Scorer Dependency</span><strong>{data.tactical.teamPlay.topGoalDependencyRate}%</strong></div>
                        </Card>
                      </Col>

                      <Col xs={24} md={12} lg={8}>
                        <Card className="tp-card" title="Disciplinary Index">
                          <div className="tp-kv"><span>PFA Yellow / Red Cards</span><strong>{data.tactical.discipline.yellowCardsFor}Y / {data.tactical.discipline.redCardsFor}R</strong></div>
                          <div className="tp-kv"><span>Opponent Yellow / Red Cards</span><strong>{data.tactical.discipline.yellowCardsAgainst}Y / {data.tactical.discipline.redCardsAgainst}R</strong></div>
                          <div className="tp-kv"><span>PFA Cards per Match</span><strong>{data.tactical.discipline.cardsPerMatchFor}</strong></div>
                          <div className="tp-kv"><span>Opponent Cards per Match</span><strong>{data.tactical.discipline.cardsPerMatchAgainst}</strong></div>
                        </Card>
                      </Col>
                    </Row>
                  ),
                },
                {
                  key: 'development',
                  label: '3. Development & Training',
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <Row gutter={[16, 16]}>
                        {/* Technical & Tactical Assessments */}
                        <Col xs={24} lg={13}>
                          <Card
                            className="tp-card"
                            title="Technical &amp; Tactical Assessment Progression"
                            extra={renderDeltaTag(data.development.assessments.deltas?.overall)}
                          >
                            {!data.development.assessments.currentTerm ? (
                              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No player assessments recorded in this period." />
                            ) : (
                              <>
                                <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
                                  <Col span={8}>
                                    <div className="tp-pillar-box">
                                      <Text type="secondary">Technique</Text>
                                      <Title level={3} style={{ margin: '2px 0' }}>
                                        {data.development.assessments.currentTerm.techniqueAvg} / 5
                                      </Title>
                                      {renderDeltaTag(data.development.assessments.deltas?.technique)}
                                    </div>
                                  </Col>
                                  <Col span={8}>
                                    <div className="tp-pillar-box">
                                      <Text type="secondary">Game Insight</Text>
                                      <Title level={3} style={{ margin: '2px 0' }}>
                                        {data.development.assessments.currentTerm.insightAvg} / 5
                                      </Title>
                                      {renderDeltaTag(data.development.assessments.deltas?.insight)}
                                    </div>
                                  </Col>
                                  <Col span={8}>
                                    <div className="tp-pillar-box">
                                      <Text type="secondary">Speed &amp; Agility</Text>
                                      <Title level={3} style={{ margin: '2px 0' }}>
                                        {data.development.assessments.currentTerm.speedAvg} / 5
                                      </Title>
                                      {renderDeltaTag(data.development.assessments.deltas?.speed)}
                                    </div>
                                  </Col>
                                </Row>

                                {data.development.assessments.weakestSubMetric && (
                                  <Alert
                                    type="info"
                                    showIcon
                                    style={{ marginBottom: 14 }}
                                    message={`Curriculum Focus: Strongest pillar is ${data.development.assessments.strongestPillar}; lowest sub-metric is ${formatSubMetricLabel(data.development.assessments.weakestSubMetric.name)} (${data.development.assessments.weakestSubMetric.score}/5).`}
                                  />
                                )}

                                <Row gutter={[16, 8]}>
                                  {Object.entries(data.development.assessments.currentTerm.subMetrics).map(([k, val]) => (
                                    <Col xs={24} sm={12} key={k}>
                                      <div className="tp-bar-label">
                                        <span>{formatSubMetricLabel(k)}</span>
                                        <strong>{val} / 5</strong>
                                      </div>
                                      <Progress
                                        percent={Math.round((val / 5) * 100)}
                                        showInfo={false}
                                        size="small"
                                        strokeColor={val >= 4 ? '#16a34a' : val >= 3 ? '#0a2240' : '#d97706'}
                                      />
                                    </Col>
                                  ))}
                                </Row>
                              </>
                            )}
                          </Card>
                        </Col>

                        {/* Training Operations & Attendance Correlation */}
                        <Col xs={24} lg={11}>
                          <Card className="tp-card" title="Training Readiness &amp; Attendance">
                            <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
                              <Col span={8}>
                                <Statistic title="Sessions" value={data.training.totalSessions} />
                              </Col>
                              <Col span={8}>
                                <Statistic title="Player Att." value={data.training.playerAttendance.attendanceRate} suffix="%" />
                              </Col>
                              <Col span={8}>
                                <Statistic title="Coach Att." value={data.training.coachAttendance.attendanceRate} suffix="%" />
                              </Col>
                            </Row>

                            <div className="tp-kv">
                              <span>Player Breakdown (P / A / E / Inj)</span>
                              <strong>
                                {data.training.playerAttendance.present} / {data.training.playerAttendance.absent} / {data.training.playerAttendance.excused} / {data.training.playerAttendance.injured}
                              </strong>
                            </div>
                            <div className="tp-kv" style={{ marginBottom: 14 }}>
                              <span>Injury Rate</span>
                              <Tag color={data.training.playerAttendance.injuryRate > 10 ? 'error' : 'default'}>
                                {data.training.playerAttendance.injuryRate}%
                              </Tag>
                            </div>

                            <Text strong style={{ display: 'block', marginBottom: 8 }}>
                              Attendance vs. Performance Correlation
                            </Text>
                            <Table
                              size="small"
                              rowKey="cohort"
                              pagination={false}
                              dataSource={data.training.attendanceCorrelation}
                              columns={[
                                { title: 'Attendance Band', dataIndex: 'cohort' },
                                { title: 'Players', dataIndex: 'playerCount', align: 'center' },
                                {
                                  title: 'Avg Assess.',
                                  dataIndex: 'avgAssessmentScore',
                                  align: 'center',
                                  render: (v: number | null) => (v !== null ? `${v}/5` : '—'),
                                },
                                { title: 'Avg Caps', dataIndex: 'avgCaps', align: 'right' },
                              ]}
                            />
                          </Card>
                        </Col>
                      </Row>

                      {/* Physical Benchmarks + Assessments by Category */}
                      <Row gutter={[16, 16]}>
                        <Col xs={24} lg={12}>
                          <Card className="tp-card" title="Assessments by Category">
                            <Table
                              size="small"
                              rowKey="categoryName"
                              pagination={false}
                              dataSource={data.development.assessments.byCategory}
                              locale={{ emptyText: 'No category assessment breakdown yet.' }}
                              columns={[
                                { title: 'Category', dataIndex: 'categoryName', render: (v: string) => <Tag color="geekblue">{v}</Tag> },
                                { title: 'Evals', dataIndex: 'count', align: 'center' },
                                { title: 'Tech', dataIndex: 'techniqueAvg', align: 'center' },
                                { title: 'Insight', dataIndex: 'insightAvg', align: 'center' },
                                { title: 'Speed', dataIndex: 'speedAvg', align: 'center' },
                                { title: 'Overall', dataIndex: 'overallAvg', align: 'right', render: (v: number) => <Text strong>{v}/5</Text> },
                              ]}
                            />
                          </Card>
                        </Col>

                        <Col xs={24} lg={12}>
                          <Card
                            className="tp-card"
                            title="Physical Development Benchmarks"
                            extra={<Tag>Coverage: {data.development.physical.coverageRate}%</Tag>}
                          >
                            <Row gutter={12} style={{ marginBottom: 12 }}>
                              <Col span={6}><Statistic title="Avg Height" value={data.development.physical.avgHeightCm ?? '—'} suffix={data.development.physical.avgHeightCm ? 'cm' : ''} /></Col>
                              <Col span={6}><Statistic title="Avg Weight" value={data.development.physical.avgWeightKg ?? '—'} suffix={data.development.physical.avgWeightKg ? 'kg' : ''} /></Col>
                              <Col span={6}><Statistic title="Avg Speed" value={data.development.physical.avgSpeedKmh ?? '—'} suffix={data.development.physical.avgSpeedKmh ? 'km/h' : ''} /></Col>
                              <Col span={6}><Statistic title="Peak Speed" value={data.development.physical.peakSpeedKmh ?? '—'} suffix={data.development.physical.peakSpeedKmh ? 'km/h' : ''} /></Col>
                            </Row>
                            <Table
                              size="small"
                              rowKey="categoryName"
                              pagination={false}
                              dataSource={data.development.physical.byCategory}
                              locale={{ emptyText: 'No physical measurements recorded in this period.' }}
                              columns={[
                                { title: 'Category', dataIndex: 'categoryName', render: (v: string) => <Tag>{v}</Tag> },
                                { title: 'Players', dataIndex: 'playerCount', align: 'center' },
                                { title: 'Height (cm)', dataIndex: 'avgHeightCm', align: 'center', render: (v: number | null) => v ?? '—' },
                                { title: 'Weight (kg)', dataIndex: 'avgWeightKg', align: 'center', render: (v: number | null) => v ?? '—' },
                                { title: 'Avg / Peak Speed', align: 'right', render: (_, r) => `${r.avgSpeedKmh ?? '—'} / ${r.peakSpeedKmh ?? '—'}` },
                              ]}
                            />
                          </Card>
                        </Col>
                      </Row>
                    </Space>
                  ),
                },
                {
                  key: 'rotation_centres',
                  label: '4. Squad Rotation & Centres',
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      {/* Multi-Centre Executive Scorecard */}
                      <Card
                        className="tp-card"
                        title={
                          <Space size={6}>
                            <BankOutlined style={{ color: '#0a2240' }} />
                            <span>Multi-Centre Executive Scorecard</span>
                          </Space>
                        }
                      >
                        <Table
                          size="small"
                          rowKey="centreId"
                          pagination={false}
                          scroll={{ x: 960 }}
                          dataSource={data.centres}
                          columns={[
                            {
                              title: 'Centre',
                              render: (_, r) => (
                                <Tag color={getCentreTagColor(r.centreCode || r.centreName)} style={{ fontWeight: 600 }}>
                                  {r.centreName}
                                </Tag>
                              ),
                            },
                            { title: 'Active Squad', dataIndex: 'activePlayers', align: 'center' },
                            {
                              title: 'Matches (W-D-L)',
                              align: 'center',
                              render: (_, r) => `${r.matchesPlayed} (${r.wins}-${r.draws}-${r.losses})`,
                            },
                            { title: 'Win %', dataIndex: 'winRate', align: 'center', render: (v: number) => `${v}%` },
                            { title: 'GF:GA', align: 'center', render: (_, r) => `${r.goalsFor}:${r.goalsAgainst}` },
                            { title: 'Sessions', dataIndex: 'trainingSessionsCount', align: 'center' },
                            { title: 'Player Att.', dataIndex: 'playerAttendanceRate', align: 'center', render: (v: number) => `${v}%` },
                            { title: 'Coach Att.', dataIndex: 'coachAttendanceRate', align: 'center', render: (v: number) => `${v}%` },
                            {
                              title: 'Avg Assess.',
                              dataIndex: 'avgAssessmentScore',
                              align: 'center',
                              render: (v: number | null) => (v !== null ? `${v}/5` : '—'),
                            },
                            { title: 'Assess. Cov.', dataIndex: 'assessmentCoverageRate', align: 'center', render: (v: number) => `${v}%` },
                            { title: 'Avg Speed', dataIndex: 'avgSpeedKmh', align: 'right', render: (v: number | null) => (v !== null ? `${v} km/h` : '—') },
                          ]}
                        />
                      </Card>

                      {/* Squad Rotation & Bench Impact */}
                      <Row gutter={[16, 16]}>
                        <Col xs={24} lg={10}>
                          <Card className="tp-card" title="Playing-Time Equity &amp; Bench Impact">
                            <div className="tp-kv"><span>Active Roster / Capped Players</span><strong>{data.squadRotation.activeRosterCount} / {data.squadRotation.playersWithCapsCount} ({data.squadRotation.utilizationRate}%)</strong></div>
                            <div className="tp-kv"><span>Zero-Cap Active Players</span><Tag color={data.squadRotation.zeroCapPlayersCount > 0 ? 'warning' : 'success'}>{data.squadRotation.zeroCapPlayersCount}</Tag></div>
                            <div className="tp-kv"><span>Avg Minutes / Active Player</span><strong>{data.squadRotation.avgMinutesPerActivePlayer} mins</strong></div>
                            <div className="tp-kv"><span>Top-5 vs. Bottom-5 Capped Avg Mins</span><strong>{data.squadRotation.top5AvgMinutes} vs. {data.squadRotation.bottom5AvgMinutes}</strong></div>
                            <div className="tp-kv"><span>Minutes Equity Ratio</span><strong>{data.squadRotation.minutesEquityRatio}</strong></div>
                            <div className="tp-kv"><span>Total Substitutions Made</span><strong>{data.squadRotation.benchImpact.totalSubstitutions}</strong></div>
                            <div className="tp-kv"><span>Avg First Substitution Minute</span><strong>{data.squadRotation.benchImpact.avgFirstSubMinute ? `${data.squadRotation.benchImpact.avgFirstSubMinute}'` : '—'}</strong></div>
                            <div className="tp-kv"><span>Bench Goals / Assists</span><strong>{data.squadRotation.benchImpact.substituteGoals}G / {data.squadRotation.benchImpact.substituteAssists}A</strong></div>
                          </Card>
                        </Col>

                        <Col xs={24} lg={14}>
                          <Card
                            className="tp-card"
                            title={`Active Players Without Match Caps (${data.squadRotation.zeroCapPlayersCount})`}
                          >
                            <Table
                              size="small"
                              rowKey="id"
                              pagination={{ pageSize: 6 }}
                              dataSource={data.squadRotation.zeroCapPlayers}
                              locale={{ emptyText: 'Every active player has featured in at least one match!' }}
                              columns={[
                                { title: 'Player', dataIndex: 'fullName', render: (v: string) => <Text strong>{v}</Text> },
                                { title: 'Position', dataIndex: 'position', render: (v: string | null) => v || '—' },
                                { title: 'Category', dataIndex: 'categoryName', render: (v: string) => <Tag>{v}</Tag> },
                                { title: 'Centre', dataIndex: 'centreName', render: (v: string | null) => v || '—' },
                              ]}
                            />
                          </Card>
                        </Col>
                      </Row>
                    </Space>
                  ),
                },
              ]}
            />
          </>
        )}
      </Spin>
    </div>
  );
};
