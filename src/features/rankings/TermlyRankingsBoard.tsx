import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar, Card, Empty, Input, Select, Space, Spin, Tabs, Tag, Tooltip, Typography } from 'antd';
import {
  CalendarOutlined,
  ClockCircleOutlined,
  FireOutlined,
  SearchOutlined,
  TrophyOutlined,
  UserOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { apiClient } from '../../config/axios';
import { getCentreTagColor } from '../../context/CentreContext';
import './TermlyRankingsBoard.scss';

const { Text } = Typography;
const { Option } = Select;

interface RankedPlayerBase {
  playerDbId: number;
  playerId: string;
  playerName: string;
  jerseyNumber: number | null;
  position: string | null;
  categoryId: number | null;
  categoryName: string | null;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  passportUrl: string | null;
}

interface ScorerRankingItem extends RankedPlayerBase {
  rank: number;
  goals: number;
  penalties: number;
  freekicks: number;
  matchesPlayed: number;
}

interface AssistRankingItem extends RankedPlayerBase {
  rank: number;
  assists: number;
  goals: number;
  matchesPlayed: number;
}

interface TrainingConsistencyItem extends RankedPlayerBase {
  rank: number;
  sessionsAttended: number;
  eligibleSessions: number;
  attendanceRate: number;
}

interface MinutesPlayedItem extends RankedPlayerBase {
  rank: number;
  minutesPlayed: number;
  matchesPlayed: number;
  starts: number;
  subAppearances: number;
}

interface TermOption {
  id: number;
  name: string;
  sessionName: string;
  displayName: string;
  startDate: string;
  endDate: string;
  isCurrentActive: boolean;
}

interface RankingsPayload {
  activeTerm: TermOption | null;
  availableTerms: TermOption[];
  summary: {
    totalPlayers: number;
    totalMatches: number;
    totalGoals: number;
    totalAssists: number;
    totalTrainingSessions: number;
  };
  rankings: {
    topScorers: ScorerRankingItem[];
    topAssists: AssistRankingItem[];
    trainingConsistency: TrainingConsistencyItem[];
    mostMinutesPlayed: MinutesPlayedItem[];
  };
}

type RankingTabKey = 'scorers' | 'assists' | 'attendance' | 'minutes';

interface TermlyRankingsBoardProps {
  /** Highlight a specific player's row (used inside the Player Portal dashboard) */
  currentPlayerId?: number | null;
  /** Optional centre filter synced from Staff Dashboard navbar */
  centreId?: number | null;
  /** Render slightly tighter header spacing when embedded inside another dashboard */
  embedded?: boolean;
}

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

const formatDateShort = (dateStr?: string) => {
  if (!dateStr) return '';
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

export const TermlyRankingsBoard: React.FC<TermlyRankingsBoardProps> = ({
  currentPlayerId = null,
  centreId = null,
  embedded = false,
}) => {
  const [payload, setPayload] = useState<RankingsPayload | null>(null);
  const [selectedTermId, setSelectedTermId] = useState<number | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<RankingTabKey>('scorers');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loadedKey, setLoadedKey] = useState<string>('');

  const requestKey = `${selectedTermId ?? 'active'}-${centreId ?? 'all'}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params: Record<string, string | number> = {};
    if (selectedTermId !== undefined) params.termId = selectedTermId;
    if (centreId !== null && centreId !== undefined) params.centreId = centreId;

    apiClient
      .get('/rankings/termly', { params })
      .then((res) => {
        if (cancelled) return;
        const data: RankingsPayload = res.data?.body || res.data;
        setPayload(data);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to fetch termly rankings:', err);
        setPayload(null);
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, selectedTermId, centreId]);

  const categories = useMemo(() => {
    const list = payload?.rankings?.topScorers || [];
    const seen = new Set<string>();
    for (const item of list) {
      if (item.categoryName) seen.add(item.categoryName);
    }
    return Array.from(seen).sort();
  }, [payload]);

  const filterList = useCallback(
    <T extends RankedPlayerBase>(items: T[]): T[] => {
      const q = searchQuery.trim().toLowerCase();
      return items.filter((item) => {
        if (categoryFilter !== 'ALL' && (item.categoryName || '') !== categoryFilter) {
          return false;
        }
        if (q) {
          const haystack = `${item.playerName} ${item.categoryName || ''} ${item.centreName || ''} #${item.jerseyNumber || ''}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
    },
    [categoryFilter, searchQuery]
  );

  const scorersList = useMemo(
    () => filterList(payload?.rankings?.topScorers || []),
    [payload, filterList]
  );
  const assistsList = useMemo(
    () => filterList(payload?.rankings?.topAssists || []),
    [payload, filterList]
  );
  const attendanceList = useMemo(
    () => filterList(payload?.rankings?.trainingConsistency || []),
    [payload, filterList]
  );
  const minutesList = useMemo(
    () => filterList(payload?.rankings?.mostMinutesPlayed || []),
    [payload, filterList]
  );

  const activeTerm = payload?.activeTerm || null;
  const availableTerms = payload?.availableTerms || [];

  const topScorerLeader = payload?.rankings?.topScorers?.[0];
  const topAssistLeader = payload?.rankings?.topAssists?.[0];
  const topAttendanceLeader = payload?.rankings?.trainingConsistency?.[0];
  const topMinutesLeader = payload?.rankings?.mostMinutesPlayed?.[0];

  const renderChartRows = <T extends RankedPlayerBase & { rank: number }>(
    items: T[],
    tone: RankingTabKey,
    getValue: (item: T) => number,
    formatPrimary: (item: T) => string,
    formatSecondary: (item: T) => string,
    formatTooltip: (item: T) => string
  ) => {
    if (items.length === 0) {
      return (
        <Empty
          description="No players match the current filter."
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          style={{ padding: '32px 0' }}
        />
      );
    }

    const maxValue = items.reduce((max, item) => Math.max(max, getValue(item)), 0);
    const podiumCandidates = items.slice(0, 3).filter((item) => getValue(item) > 0);
    const medals = ['🥇', '🥈', '🥉'];

    return (
      <div>
        {podiumCandidates.length > 0 && (
          <div className="rankings-podium">
            {podiumCandidates.map((item, index) => (
              <div key={item.playerDbId} className={`podium-card place-${index + 1}`}>
                <span className="podium-medal" aria-hidden="true">{medals[index]}</span>
                <Avatar src={item.passportUrl || undefined} icon={!item.passportUrl ? <UserOutlined /> : undefined} size={40}>
                  {getInitials(item.playerName)}
                </Avatar>
                <div className="podium-info">
                  <strong title={item.playerName}>{item.playerName}</strong>
                  <span>
                    {item.categoryName || 'Squad'}
                    {item.centreCode ? ` • ${item.centreCode}` : ''}
                  </span>
                </div>
                <span className="podium-score">{formatPrimary(item)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="rankings-chart-list" role="list">
          {items.map((item) => {
            const val = getValue(item);
            const pct = maxValue > 0 ? Math.max(val > 0 ? 4 : 0, Math.round((val / maxValue) * 100)) : 0;
            const isMe = currentPlayerId !== null && Number(currentPlayerId) === Number(item.playerDbId);
            const rankClass =
              val > 0 && item.rank === 1
                ? 'rank-1'
                : val > 0 && item.rank === 2
                  ? 'rank-2'
                  : val > 0 && item.rank === 3
                    ? 'rank-3'
                    : '';

            return (
              <div
                key={item.playerDbId}
                role="listitem"
                className={`rankings-chart-row ${isMe ? 'is-current-player' : ''}`}
              >
                <span className={`rank-badge ${rankClass}`}>#{item.rank}</span>

                <div className="chart-player-cell">
                  <Avatar
                    src={item.passportUrl || undefined}
                    size={36}
                    style={{ backgroundColor: '#0a2240', flexShrink: 0 }}
                  >
                    {getInitials(item.playerName)}
                  </Avatar>
                  <div className="player-text">
                    <div className="player-name-line">
                      <strong title={item.playerName}>{item.playerName}</strong>
                      {isMe && <Tag color="blue" style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}>YOU</Tag>}
                    </div>
                    <div className="player-meta-line">
                      {item.jerseyNumber !== null && <span>#{item.jerseyNumber}</span>}
                      {item.categoryName && <span>{item.categoryName}</span>}
                      {item.centreName && (
                        <Tag
                          color={getCentreTagColor(item.centreCode || item.centreName)}
                          style={{ margin: 0, fontSize: 10, lineHeight: '15px', padding: '0 5px' }}
                        >
                          {item.centreCode || item.centreName}
                        </Tag>
                      )}
                    </div>
                  </div>
                </div>

                <Tooltip title={formatTooltip(item)}>
                  <div className="chart-bar-track-wrap">
                    <div className="chart-bar-track">
                      <div
                        className={`chart-bar-fill tone-${tone}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Tooltip>

                <div className="chart-value-cell">
                  <span className="primary-stat">{formatPrimary(item)}</span>
                  <span className="secondary-stat">{formatSecondary(item)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={`termly-rankings-board ${embedded ? 'embedded' : 'standalone'}`}>
      <div className="rankings-header-card">
        <div className="rankings-header-top">
          <div>
            <span className="rankings-eyebrow">
              <TrophyOutlined /> TERMLY PERFORMANCE LEADERBOARDS
            </span>
            <h2>Academy Termly Rankings</h2>
            <p className="rankings-subtitle">
              {activeTerm ? (
                <>
                  <span>
                    <CalendarOutlined /> {activeTerm.displayName} ({formatDateShort(activeTerm.startDate)} –{' '}
                    {formatDateShort(activeTerm.endDate)})
                  </span>
                  {activeTerm.isCurrentActive && (
                    <Tag color="green" style={{ margin: 0, fontWeight: 700 }}>Current Term</Tag>
                  )}
                </>
              ) : (
                <span>No active academic term configured yet.</span>
              )}
            </p>
          </div>

          {availableTerms.length > 0 && (
            <div className="rankings-controls">
              <Select
                value={selectedTermId ?? activeTerm?.id}
                onChange={(val) => setSelectedTermId(val)}
                style={{ minWidth: 230 }}
                placeholder="Select term"
              >
                {availableTerms.map((t) => (
                  <Option key={t.id} value={t.id}>
                    {t.displayName} {t.isCurrentActive ? '(Active)' : ''}
                  </Option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </div>

      <Spin spinning={loading} tip="Loading termly rankings...">
        {/* Summary KPI Leader Cards */}
        <div className="rankings-kpi-grid">
          <button
            type="button"
            className={`rankings-kpi-card tone-scorers ${activeTab === 'scorers' ? 'active' : ''}`}
            onClick={() => setActiveTab('scorers')}
          >
            <div className="kpi-top">
              <span className="kpi-title">Top Scorer</span>
              <span className="kpi-icon" aria-hidden="true">⚽</span>
            </div>
            <div className="kpi-leader-name">
              {topScorerLeader && topScorerLeader.goals > 0 ? topScorerLeader.playerName : 'No goals yet'}
            </div>
            <div className="kpi-value-row">
              <span className="kpi-metric">{topScorerLeader?.goals ?? 0}</span>
              <span className="kpi-sub">{payload?.summary?.totalGoals ?? 0} term goals</span>
            </div>
          </button>

          <button
            type="button"
            className={`rankings-kpi-card tone-assists ${activeTab === 'assists' ? 'active' : ''}`}
            onClick={() => setActiveTab('assists')}
          >
            <div className="kpi-top">
              <span className="kpi-title">Top Assists</span>
              <span className="kpi-icon" aria-hidden="true">🎯</span>
            </div>
            <div className="kpi-leader-name">
              {topAssistLeader && topAssistLeader.assists > 0 ? topAssistLeader.playerName : 'No assists yet'}
            </div>
            <div className="kpi-value-row">
              <span className="kpi-metric">{topAssistLeader?.assists ?? 0}</span>
              <span className="kpi-sub">{payload?.summary?.totalAssists ?? 0} term assists</span>
            </div>
          </button>

          <button
            type="button"
            className={`rankings-kpi-card tone-attendance ${activeTab === 'attendance' ? 'active' : ''}`}
            onClick={() => setActiveTab('attendance')}
          >
            <div className="kpi-top">
              <span className="kpi-title">Training Consistency</span>
              <span className="kpi-icon" aria-hidden="true">🔥</span>
            </div>
            <div className="kpi-leader-name">
              {topAttendanceLeader && topAttendanceLeader.sessionsAttended > 0
                ? topAttendanceLeader.playerName
                : 'No attendance yet'}
            </div>
            <div className="kpi-value-row">
              <span className="kpi-metric">{topAttendanceLeader?.sessionsAttended ?? 0}</span>
              <span className="kpi-sub">{payload?.summary?.totalTrainingSessions ?? 0} term sessions</span>
            </div>
          </button>

          <button
            type="button"
            className={`rankings-kpi-card tone-minutes ${activeTab === 'minutes' ? 'active' : ''}`}
            onClick={() => setActiveTab('minutes')}
          >
            <div className="kpi-top">
              <span className="kpi-title">Most Minutes Played</span>
              <span className="kpi-icon" aria-hidden="true">⏱️</span>
            </div>
            <div className="kpi-leader-name">
              {topMinutesLeader && topMinutesLeader.minutesPlayed > 0
                ? topMinutesLeader.playerName
                : 'No match mins yet'}
            </div>
            <div className="kpi-value-row">
              <span className="kpi-metric">{topMinutesLeader?.minutesPlayed ?? 0}&apos;</span>
              <span className="kpi-sub">{payload?.summary?.totalMatches ?? 0} term matches</span>
            </div>
          </button>
        </div>

        <Card className="rankings-main-card">
          <div className="rankings-toolbar">
            <Space size={8} wrap>
              <Text strong style={{ color: '#0a2240', fontSize: 15 }}>
                All Players Ranked (Descending)
              </Text>
              <Tag color="geekblue" style={{ margin: 0 }}>
                {scorersList.length} Players
              </Tag>
            </Space>

            <div className="toolbar-filters">
              <Input
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                placeholder="Search player..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                allowClear
                style={{ width: 200 }}
              />
              {categories.length > 0 && (
                <Select
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  style={{ width: 160 }}
                >
                  <Option value="ALL">All Categories</Option>
                  {categories.map((cat) => (
                    <Option key={cat} value={cat}>
                      {cat}
                    </Option>
                  ))}
                </Select>
              )}
            </div>
          </div>

          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as RankingTabKey)}
            items={[
              {
                key: 'scorers',
                label: (
                  <span>
                    <TrophyOutlined /> Top Scorers
                  </span>
                ),
                children: renderChartRows(
                  scorersList,
                  'scorers',
                  (item) => item.goals,
                  (item) => `${item.goals} ${item.goals === 1 ? 'goal' : 'goals'}`,
                  (item) => {
                    const extras: string[] = [];
                    if (item.penalties > 0) extras.push(`${item.penalties} Pen`);
                    if (item.freekicks > 0) extras.push(`${item.freekicks} FK`);
                    extras.push(`${item.matchesPlayed} ${item.matchesPlayed === 1 ? 'match' : 'matches'}`);
                    return extras.join(' • ');
                  },
                  (item) =>
                    `${item.playerName}: ${item.goals} goals in ${item.matchesPlayed} match(es)` +
                    (item.penalties > 0 ? ` (${item.penalties} penalty)` : '')
                ),
              },
              {
                key: 'assists',
                label: (
                  <span>
                    <ThunderboltOutlined /> Top Assists
                  </span>
                ),
                children: renderChartRows(
                  assistsList,
                  'assists',
                  (item) => item.assists,
                  (item) => `${item.assists} ${item.assists === 1 ? 'assist' : 'assists'}`,
                  (item) => `${item.goals}G • ${item.matchesPlayed} ${item.matchesPlayed === 1 ? 'match' : 'matches'}`,
                  (item) =>
                    `${item.playerName}: ${item.assists} assists & ${item.goals} goals in ${item.matchesPlayed} match(es)`
                ),
              },
              {
                key: 'attendance',
                label: (
                  <span>
                    <FireOutlined /> Training Consistency
                  </span>
                ),
                children: renderChartRows(
                  attendanceList,
                  'attendance',
                  (item) => item.sessionsAttended,
                  (item) => `${item.sessionsAttended} ${item.sessionsAttended === 1 ? 'session' : 'sessions'}`,
                  (item) =>
                    item.eligibleSessions > 0
                      ? `${item.sessionsAttended}/${item.eligibleSessions} (${item.attendanceRate}%)`
                      : '0 sessions held',
                  (item) =>
                    `${item.playerName}: Attended ${item.sessionsAttended} of ${item.eligibleSessions} eligible term training sessions (${item.attendanceRate}%)`
                ),
              },
              {
                key: 'minutes',
                label: (
                  <span>
                    <ClockCircleOutlined /> Most Minutes Played
                  </span>
                ),
                children: renderChartRows(
                  minutesList,
                  'minutes',
                  (item) => item.minutesPlayed,
                  (item) => `${item.minutesPlayed} mins`,
                  (item) => `${item.starts} ${item.starts === 1 ? 'start' : 'starts'} • ${item.subAppearances} sub`,
                  (item) =>
                    `${item.playerName}: ${item.minutesPlayed} minutes across ${item.matchesPlayed} match(es) (${item.starts} starts, ${item.subAppearances} sub appearances)`
                ),
              },
            ]}
          />
        </Card>
      </Spin>
    </div>
  );
};
