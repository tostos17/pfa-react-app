import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { trackEvent } from '../../utils/analytics';
import { Modal, Spin, Tag } from 'antd';
import {
  CalendarOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  HistoryOutlined,
  ReloadOutlined,
  RightOutlined,
  TeamOutlined,
  TrophyOutlined,
} from '@ant-design/icons';

export interface PublicMatch {
  id: number;
  categoryId?: number | null;
  categoryName: string | null;
  opponentName: string;
  date: string;
  time: string;
  venue: string;
  started: boolean;
  isLive: boolean;
  ended: boolean;
  isHomeMatch: boolean;
  isAwayMatch: boolean;
  homeTeamScore: number;
  awayTeamScore: number;
  type: 'FRIENDLY' | 'COMPETITIVE' | string;
  halfDuration: number;
  isExtraTime?: boolean;
  isPenaltyShootout?: boolean;
  homeTeamPenaltyScore?: number;
  awayTeamPenaltyScore?: number;
  status?: string;
  currentHalfStart?: string | null;
  photoUrls?: string[];
  videoUrls?: string[];
}

interface TimelineEvent {
  type: string;
  matchTime: string;
  description: string;
  primaryPlayerName?: string | null;
  scorerName?: string;
  playerName?: string;
  isOwnGoal?: boolean;
  isPenalty?: boolean;
  isFreekick?: boolean;
}

interface GroupedGoalScorer {
  scorer: string;
  goals: { minute: string; tag?: 'P' | 'FK' }[];
}

interface LineupPlayer {
  id: number;
  firstName: string;
  lastName: string;
  jerseyNumber?: number | null;
  position?: string | null;
}

interface PublicMatchCenterProps {
  onLiveCountChange?: (count: number) => void;
}

const publicApi = axios.create({
  baseURL: (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  timeout: 8000,
});

const computeLiveClock = (match: PublicMatch, nowMs: number): string => {
  if (!match) return "0'";
  if (match.status === 'HALFTIME') return 'HT';
  if (match.status === 'COMPLETED' || match.ended) return 'FT';
  if (!match.currentHalfStart) return match.status === 'SECOND_HALF' ? `${match.halfDuration || 45}'` : "1'";

  const startMs = new Date(match.currentHalfStart).getTime();
  if (isNaN(startMs)) return "1'";

  const elapsedMinutes = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  const halfDur = match.halfDuration || 45;

  if (match.status === 'FIRST_HALF') {
    if (elapsedMinutes > halfDur) {
      return `${halfDur}+${elapsedMinutes - halfDur}'`;
    }
    return `${Math.max(1, elapsedMinutes)}'`;
  }

  if (match.status === 'SECOND_HALF') {
    if (elapsedMinutes > halfDur) {
      return `${halfDur * 2}+${elapsedMinutes - halfDur}'`;
    }
    return `${halfDur + elapsedMinutes}'`;
  }

  return `${Math.max(1, elapsedMinutes)}'`;
};

const formatMatchDate = (dateStr?: string) => {
  if (!dateStr) return 'TBA';
  try {
    const parsed = new Date(`${dateStr}T00:00:00`);
    return parsed.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

const formatKickoffTime = (timeStr?: string) => {
  if (!timeStr) return 'TBA';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const h = parseInt(parts[0], 10);
  const m = parts[1];
  if (isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${m} ${suffix}`;
};

const getPfaScore = (match: PublicMatch): number =>
  match.isHomeMatch ? match.homeTeamScore : match.awayTeamScore;

const getPfaOutcome = (match: PublicMatch): { label: string; tone: 'win' | 'draw' | 'loss' } => {
  const pfaScore = getPfaScore(match);
  const oppScore = match.isHomeMatch ? match.awayTeamScore : match.homeTeamScore;
  if (pfaScore > oppScore) return { label: 'WIN', tone: 'win' };
  if (pfaScore < oppScore) return { label: 'LOSS', tone: 'loss' };
  return { label: 'DRAW', tone: 'draw' };
};

const formatGoalMinute = (rawTime?: string | null): string => {
  if (!rawTime) return '';
  const cleaned = String(rawTime).trim().replace(/'+$/, '');
  return cleaned ? `${cleaned}'` : '';
};

const extractTimelineList = (raw: unknown): TimelineEvent[] => {
  if (Array.isArray(raw)) return raw as TimelineEvent[];
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as { timeline?: unknown; body?: unknown };
  if (obj.body && typeof obj.body === 'object' && !Array.isArray(obj.body)) {
    const bodyTimeline = (obj.body as { timeline?: unknown }).timeline;
    if (Array.isArray(bodyTimeline)) return bodyTimeline as TimelineEvent[];
  }
  if (Array.isArray(obj.timeline)) return obj.timeline as TimelineEvent[];
  if (Array.isArray(obj.body)) return obj.body as TimelineEvent[];
  return [];
};

const extractPfaGoalScorers = (events: TimelineEvent[]): GroupedGoalScorer[] => {
  const grouped = new Map<string, GroupedGoalScorer>();

  for (const evt of events) {
    if (!evt) continue;
    const typeUpper = (evt.type || '').toUpperCase();
    const rawDesc = (evt.description || '').trim();
    const descLower = rawDesc.toLowerCase();

    if (typeUpper !== 'GOAL') continue;
    if (
      descLower === 'goal conceded' ||
      descLower === 'opponent goal disallowed' ||
      descLower.includes('conceded') ||
      descLower.includes('disallowed') ||
      evt.isOwnGoal === true ||
      /\bown[\s-]*goal\b|\(og\)/i.test(rawDesc)
    ) {
      continue;
    }

    let tag: 'P' | 'FK' | undefined;
    if (evt.isPenalty === true || /\bpenalty\b|\(pen\.?\)|\(p\)/i.test(rawDesc)) {
      tag = 'P';
    } else if (evt.isFreekick === true || /\bfree[\s-]*kick\b|\(fk\)/i.test(rawDesc)) {
      tag = 'FK';
    }

    let scorerName = (evt.primaryPlayerName || evt.scorerName || evt.playerName || '').trim();
    if (!scorerName) {
      scorerName = rawDesc
        .replace(/^[^\p{L}\p{N}#]+/u, '')
        .replace(/\s*\(assist:[^)]*\)/gi, '')
        .replace(/\s*\((?:pen(?:alty)?\.?|p|free[\s-]*kick|fk|open\s*play|regular|goal|pfa)\)/gi, '')
        .replace(/\s*\(\d+(?:\s*\+\s*\d+)?'?\)\s*$/, '')
        .replace(/^(?:(?:penalty|pen|free[\s-]*kick|fk)\s+)?goal(?:\s+scored)?(?:\s+by|\s*[:\-!]\s*|\s+)/i, '')
        .replace(/\s+at\s+\d+(?:\s*\+\s*\d+)?'?$/i, '')
        .replace(/\s+scored(?:\s+a(?:\s+(?:penalty|free[\s-]*kick))?\s+goal)?$/i, '')
        .replace(/\s*[-–—]\s*(?:pen(?:alty)?|free[\s-]*kick|open\s*play|regular)$/i, '')
        .replace(/^#\d+\s+/, '')
        .trim();
    }

    if (!scorerName || /^goal$/i.test(scorerName)) {
      scorerName = rawDesc || 'PFA Scorer';
    }

    const minute = formatGoalMinute(evt.matchTime);
    const key = scorerName.toLowerCase();
    const existing = grouped.get(key);
    if (existing) {
      existing.goals.push({ minute, tag });
    } else {
      grouped.set(key, {
        scorer: scorerName,
        goals: [{ minute, tag }],
      });
    }
  }

  return Array.from(grouped.values());
};

const formatScorerMinutes = (goals: GroupedGoalScorer['goals']): string =>
  goals
    .map((g) => [g.minute, g.tag ? `(${g.tag})` : ''].filter(Boolean).join(' '))
    .filter(Boolean)
    .join(', ');

const getTimelineIcon = (evt: TimelineEvent) => {
  if (evt.type === 'GOAL') return '⚽';
  if (evt.type === 'SUBSTITUTION') return '🔄';
  if (evt.type === 'CARD_YELLOW') return '🟨';
  if (evt.type === 'CARD_RED') return '🟥';
  if (evt.type === 'CORNER') return '🚩';
  if (evt.type === 'FREEKICK') return '🦶';
  if (evt.type === 'SHOT_ON_TARGET') return '🎯';
  if (evt.type === 'SAVE') return '🧤';
  if (evt.type === 'MISSED_CHANCE') return '💨';
  if (evt.type === 'MISSED_PENALTY') return '🚫';
  if (evt.description === 'Goal Conceded') return '🥅';
  if (evt.description === 'Opponent Goal Disallowed') return '❌';
  return '📣';
};

const getTimelineTagColor = (evt: TimelineEvent) => {
  if (evt.type === 'GOAL') return 'orange';
  if (evt.type === 'SHOT_ON_TARGET') return 'green';
  if (evt.type === 'SAVE') return 'purple';
  if (evt.type === 'MISSED_PENALTY') return 'magenta';
  if (evt.type === 'MISSED_CHANCE' || evt.type === 'CARD_YELLOW') return 'gold';
  if (evt.type === 'CARD_RED' || evt.description === 'Goal Conceded') return 'red';
  return 'blue';
};

export const PublicMatchCenter: React.FC<PublicMatchCenterProps> = ({ onLiveCountChange }) => {
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'live' | 'upcoming' | 'results'>('upcoming');
  const [tabInitialized, setTabInitialized] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Match details modal state
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [lineup, setLineup] = useState<LineupPlayer[]>([]);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);

  // PFA goal scorers keyed by match ID (fetched from match timeline)
  const [scorersByMatchId, setScorersByMatchId] = useState<Record<number, GroupedGoalScorer[]>>({});
  const fetchedEndedIdsRef = useRef<Set<number>>(new Set());

  const fetchMatches = useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
      fetchedEndedIdsRef.current.clear();
    }
    try {
      const res = await publicApi.get('/matches');
      const data = res.data;
      let list: PublicMatch[] = [];
      if (Array.isArray(data)) list = data;
      else if (Array.isArray(data?.content)) list = data.content;
      else if (Array.isArray(data?.body)) list = data.body;
      else if (Array.isArray(data?.body?.content)) list = data.body.content;

      setMatches(list);
      setLastUpdated(new Date());
    } catch {
      // Fail gracefully on public landing page
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const liveMatches = useMemo(
    () => matches.filter((m) => m.isLive && !m.ended && m.status !== 'CANCELLED'),
    [matches]
  );

  const upcomingMatches = useMemo(
    () =>
      matches
        .filter((m) => !m.started && !m.ended && m.status !== 'CANCELLED')
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [matches]
  );

  const recentResults = useMemo(
    () =>
      matches
        .filter((m) => m.ended && m.status !== 'CANCELLED')
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
    [matches]
  );

  const visibleRecentResults = useMemo(() => recentResults.slice(0, 6), [recentResults]);

  const selectedMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) || null,
    [matches, selectedMatchId]
  );

  // Notify parent navbar of live match count
  useEffect(() => {
    onLiveCountChange?.(liveMatches.length);
  }, [liveMatches.length, onLiveCountChange]);

  // Initial fetch
  useEffect(() => {
    fetchMatches(false);
  }, [fetchMatches]);

  // Pick the most relevant default tab once initial data arrives
  useEffect(() => {
    if (loading || tabInitialized) return;
    if (liveMatches.length > 0) setActiveTab('live');
    else if (upcomingMatches.length > 0) setActiveTab('upcoming');
    else if (recentResults.length > 0) setActiveTab('results');
    setTabInitialized(true);
  }, [loading, tabInitialized, liveMatches.length, upcomingMatches.length, recentResults.length]);

  // Auto-poll: every 15s when live matches are active, every 60s otherwise
  useEffect(() => {
    const intervalMs = liveMatches.length > 0 ? 15000 : 60000;
    const pollId = window.setInterval(() => {
      fetchMatches(false);
    }, intervalMs);
    return () => window.clearInterval(pollId);
  }, [liveMatches.length, fetchMatches]);

  // Tick live match clocks smoothly every second when live matches exist
  useEffect(() => {
    if (liveMatches.length === 0) return;
    const tickId = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tickId);
  }, [liveMatches.length]);

  // Fetch PFA goal scorers for live matches and visible recent results where PFA scored
  useEffect(() => {
    const targets = [...liveMatches, ...visibleRecentResults].filter((m) => {
      if (getPfaScore(m) <= 0) return false;
      if (m.ended && fetchedEndedIdsRef.current.has(m.id)) return false;
      return true;
    });

    if (targets.length === 0) return;

    let cancelled = false;

    const loadScorers = async () => {
      const results = await Promise.allSettled(
        targets.map(async (match) => {
          const res = await publicApi.get(`/matches/${match.id}/timeline`);
          const events = extractTimelineList(res.data);
          return {
            matchId: match.id,
            ended: match.ended,
            scorers: extractPfaGoalScorers(events),
          };
        })
      );

      if (cancelled) return;

      const updates: Record<number, GroupedGoalScorer[]> = {};
      for (const item of results) {
        if (item.status === 'fulfilled') {
          const { matchId, ended, scorers } = item.value;
          updates[matchId] = scorers;
          if (ended) {
            fetchedEndedIdsRef.current.add(matchId);
          }
        }
      }

      if (Object.keys(updates).length > 0) {
        setScorersByMatchId((prev) => ({ ...prev, ...updates }));
      }
    };

    loadScorers();

    return () => {
      cancelled = true;
    };
  }, [liveMatches, visibleRecentResults, lastUpdated]);

  const fetchMatchDetails = useCallback(async (matchId: number, silent = false) => {
    if (!silent) setLoadingDetails(true);
    try {
      const [timelineRes, lineupRes] = await Promise.allSettled([
        publicApi.get(`/matches/${matchId}/timeline`),
        publicApi.get(`/matches/${matchId}/lineup/details`),
      ]);

      if (timelineRes.status === 'fulfilled') {
        const tData = extractTimelineList(timelineRes.value.data);
        setTimeline(tData);
        setScorersByMatchId((prev) => ({
          ...prev,
          [matchId]: extractPfaGoalScorers(tData),
        }));
      }
      if (lineupRes.status === 'fulfilled') {
        const lData = lineupRes.value.data?.body || lineupRes.value.data || [];
        setLineup(Array.isArray(lData) ? lData : []);
      }
    } finally {
      if (!silent) setLoadingDetails(false);
    }
  }, []);

  const openMatchModal = (match: PublicMatch) => {
    trackEvent(match.isLive && !match.ended ? 'LIVE_MATCH_VIEW' : 'MATCH_CENTER_OPEN');
    setSelectedMatchId(match.id);
    setTimeline([]);
    setLineup([]);
    fetchMatchDetails(match.id, false);
  };

  // Auto-refresh open modal timeline every 15s if the selected match is live
  useEffect(() => {
    if (!selectedMatch || !selectedMatch.isLive || selectedMatch.ended) return;
    const id = window.setInterval(() => {
      fetchMatchDetails(selectedMatch.id, true);
    }, 15000);
    return () => window.clearInterval(id);
  }, [selectedMatch, fetchMatchDetails]);

  const renderLiveSpotlightCard = (match: PublicMatch) => {
    const homeTeam = match.isHomeMatch ? 'Pioneers FA' : match.opponentName;
    const awayTeam = match.isHomeMatch ? match.opponentName : 'Pioneers FA';
    const liveClock = computeLiveClock(match, nowMs);
    const phaseLabel =
      match.status === 'HALFTIME'
        ? 'Halftime'
        : match.status === 'SECOND_HALF'
          ? '2nd Half'
          : '1st Half';
    const pfaScorers = getPfaScore(match) > 0 ? scorersByMatchId[match.id] || [] : [];

    return (
      <div key={match.id} className="live-spotlight-card">
        <div className="live-spotlight-top">
          <div className="live-status-group">
            <span className="live-pulse-pill">
              <span className="pulse-dot" /> LIVE • {liveClock}
            </span>
            <span className="live-phase-tag">{phaseLabel}</span>
          </div>
          <div className="match-meta-pills">
            {match.categoryName && <span className="meta-pill pill-gold">{match.categoryName}</span>}
            <span className="meta-pill pill-outline">{match.type}</span>
          </div>
        </div>

        <div className="live-scoreboard-row">
          <div className={`team-side ${match.isHomeMatch ? 'is-pfa' : ''}`}>
            <span className="team-tag">HOME</span>
            <strong>{homeTeam}</strong>
          </div>

          <div className="live-score-box">
            <span>{match.homeTeamScore}</span>
            <span className="score-divider">-</span>
            <span>{match.awayTeamScore}</span>
          </div>

          <div className={`team-side away ${!match.isHomeMatch ? 'is-pfa' : ''}`}>
            <span className="team-tag">AWAY</span>
            <strong>{awayTeam}</strong>
          </div>
        </div>

        {pfaScorers.length > 0 && (
          <div className="live-scorers-strip" aria-label="Pioneers Football Academy goal scorers">
            <span className="live-scorers-label">
              <span aria-hidden="true">⚽</span> PFA Scorers
            </span>
            <div className="live-scorers-list">
              {pfaScorers.map((item) => {
                const mins = formatScorerMinutes(item.goals);
                return (
                  <span key={item.scorer} className="live-scorer-pill">
                    <strong>{item.scorer}</strong>
                    {mins && <span className="live-scorer-min">{mins}</span>}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="live-spotlight-footer">
          <div className="match-venue-line">
            <span><EnvironmentOutlined /> {match.venue}</span>
            <span><CalendarOutlined /> {formatMatchDate(match.date)}</span>
          </div>
          <button
            type="button"
            className="match-action-link light"
            onClick={() => openMatchModal(match)}
          >
            Live Timeline &amp; Lineup <RightOutlined />
          </button>
        </div>
      </div>
    );
  };

  return (
    <section id="matches" className="pfa-section pfa-match-center">
      <div className="pfa-container">
        <div className="match-section-header">
          <div>
            <span className="section-eyebrow">MATCHDAY CENTER</span>
            <h2>Live Scores, Fixtures &amp; Results</h2>
            <p>
              Follow Pioneers Football Academy squads in real time across friendly showcases and competitive tournaments.
            </p>
          </div>

          <div className="match-refresh-bar">
            {liveMatches.length > 0 && (
              <span className="auto-sync-badge">
                <span className="pulse-dot" /> Auto-updating live
              </span>
            )}
            <button
              type="button"
              className="match-refresh-btn"
              onClick={() => fetchMatches(true)}
              disabled={refreshing}
              title="Refresh match updates"
            >
              <ReloadOutlined spin={refreshing} /> {refreshing ? 'Syncing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Dedicated Live Spotlight Strip whenever at least 1 match is live */}
        {liveMatches.length > 0 && (
          <div className="live-spotlight-grid">
            {liveMatches.map(renderLiveSpotlightCard)}
          </div>
        )}

        {/* Filter Tabs */}
        <div className="match-tabs-bar" role="tablist" aria-label="Match Center Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'live'}
            className={`match-tab-btn ${activeTab === 'live' ? 'active' : ''}`}
            onClick={() => setActiveTab('live')}
          >
            {liveMatches.length > 0 && <span className="pulse-dot small" />}
            Live Now <span className="tab-count">{liveMatches.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'upcoming'}
            className={`match-tab-btn ${activeTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => setActiveTab('upcoming')}
          >
            Upcoming Fixtures <span className="tab-count">{upcomingMatches.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'results'}
            className={`match-tab-btn ${activeTab === 'results' ? 'active' : ''}`}
            onClick={() => setActiveTab('results')}
          >
            Recent Results <span className="tab-count">{recentResults.length}</span>
          </button>
        </div>

        {/* Tab Content */}
        {loading ? (
          <div className="match-empty-panel">
            <Spin tip="Loading match schedules & live scores..." />
          </div>
        ) : activeTab === 'live' ? (
          liveMatches.length === 0 ? (
            <div className="match-empty-panel">
              <TrophyOutlined className="empty-icon" />
              <h3>No Matches Live Right Now</h3>
              <p>
                Check our upcoming fixtures for the next kick-off. Live scores and minute-by-minute updates appear here
                automatically once a match kicks off.
              </p>
              {upcomingMatches.length > 0 && (
                <button
                  type="button"
                  className="pfa-btn pfa-btn-navy"
                  onClick={() => setActiveTab('upcoming')}
                >
                  View Upcoming Fixtures <RightOutlined />
                </button>
              )}
            </div>
          ) : (
            <div className="live-info-note">
              Live match cards are pinned above and refresh automatically every 15 seconds. Tap{' '}
              <strong>Live Timeline &amp; Lineup</strong> on any match for minute-by-minute events.
            </div>
          )
        ) : activeTab === 'upcoming' ? (
          upcomingMatches.length === 0 ? (
            <div className="match-empty-panel">
              <CalendarOutlined className="empty-icon" />
              <h3>No Upcoming Fixtures Scheduled Yet</h3>
              <p>New fixtures for our U10, U13, and U15 squads will appear here as soon as they are published.</p>
            </div>
          ) : (
            <div className="match-cards-grid">
              {upcomingMatches.slice(0, 6).map((match) => {
                const homeTeam = match.isHomeMatch ? 'Pioneers FA' : match.opponentName;
                const awayTeam = match.isHomeMatch ? match.opponentName : 'Pioneers FA';
                return (
                  <article key={match.id} className="fixture-card">
                    <div className="fixture-card-top">
                      <div className="fixture-badges">
                        {match.categoryName && (
                          <span className="fixture-chip chip-category">{match.categoryName}</span>
                        )}
                        <span className={`fixture-chip ${match.type === 'COMPETITIVE' ? 'chip-comp' : 'chip-friendly'}`}>
                          {match.type}
                        </span>
                      </div>
                      <span className="fixture-status-pill">UPCOMING</span>
                    </div>

                    <div className="fixture-matchup">
                      <div className={`fixture-team ${match.isHomeMatch ? 'is-pfa' : ''}`}>
                        <span className="side-label">HOME</span>
                        <strong>{homeTeam}</strong>
                      </div>
                      <span className="fixture-vs">VS</span>
                      <div className={`fixture-team away ${!match.isHomeMatch ? 'is-pfa' : ''}`}>
                        <span className="side-label">AWAY</span>
                        <strong>{awayTeam}</strong>
                      </div>
                    </div>

                    <div className="fixture-details">
                      <span><CalendarOutlined /> {formatMatchDate(match.date)}</span>
                      <span><ClockCircleOutlined /> {formatKickoffTime(match.time)}</span>
                      <span className="fixture-venue"><EnvironmentOutlined /> {match.venue}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : recentResults.length === 0 ? (
          <div className="match-empty-panel">
            <TrophyOutlined className="empty-icon" />
            <h3>No Completed Results Yet</h3>
            <p>Full-time scores, goal scorers, and match timelines will be archived here after each fixture.</p>
          </div>
        ) : (
          <div className="match-cards-grid">
            {visibleRecentResults.map((match) => {
              const homeTeam = match.isHomeMatch ? 'Pioneers FA' : match.opponentName;
              const awayTeam = match.isHomeMatch ? match.opponentName : 'Pioneers FA';
              const outcome = getPfaOutcome(match);
              const pfaScorers = getPfaScore(match) > 0 ? scorersByMatchId[match.id] || [] : [];
              return (
                <article
                  key={match.id}
                  className="fixture-card result-card"
                  onClick={() => openMatchModal(match)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') openMatchModal(match);
                  }}
                >
                  <div className="fixture-card-top">
                    <div className="fixture-badges">
                      {match.categoryName && (
                        <span className="fixture-chip chip-category">{match.categoryName}</span>
                      )}
                      <span className={`fixture-chip ${match.type === 'COMPETITIVE' ? 'chip-comp' : 'chip-friendly'}`}>
                        {match.type}
                      </span>
                    </div>
                    <span className={`outcome-pill outcome-${outcome.tone}`}>{outcome.label}</span>
                  </div>

                  <div className="fixture-matchup">
                    <div className={`fixture-team ${match.isHomeMatch ? 'is-pfa' : ''}`}>
                      <span className="side-label">HOME</span>
                      <strong>{homeTeam}</strong>
                    </div>
                    <div className="result-score-pill">
                      {match.homeTeamScore} - {match.awayTeamScore}
                    </div>
                    <div className={`fixture-team away ${!match.isHomeMatch ? 'is-pfa' : ''}`}>
                      <span className="side-label">AWAY</span>
                      <strong>{awayTeam}</strong>
                    </div>
                  </div>

                  {pfaScorers.length > 0 && (
                    <div className="match-scorers-box" aria-label="Pioneers Football Academy goal scorers">
                      <span className="scorers-label">
                        <span className="scorer-ball" aria-hidden="true">⚽</span> PFA Goal Scorers
                      </span>
                      <div className="scorers-list">
                        {pfaScorers.map((item) => {
                          const mins = formatScorerMinutes(item.goals);
                          return (
                            <span key={item.scorer} className="scorer-chip">
                              <strong className="scorer-name">{item.scorer}</strong>
                              {mins && <span className="scorer-minutes">{mins}</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="fixture-details">
                    <span><CalendarOutlined /> {formatMatchDate(match.date)}</span>
                    <span className="fixture-venue"><EnvironmentOutlined /> {match.venue}</span>
                  </div>

                  <div className="fixture-card-footer">
                    <span className="match-action-link">
                      View Match Timeline &amp; Lineup <RightOutlined />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {lastUpdated && (
          <div className="match-last-synced">
            Last updated at {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        )}
      </div>

      {/* Match Timeline & Lineup Modal */}
      <Modal
        open={Boolean(selectedMatch)}
        onCancel={() => setSelectedMatchId(null)}
        footer={null}
        width="min(680px, 95vw)"
        destroyOnClose
        title={
          selectedMatch ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>
                {selectedMatch.isHomeMatch ? 'Pioneers FA' : selectedMatch.opponentName} vs{' '}
                {selectedMatch.isHomeMatch ? selectedMatch.opponentName : 'Pioneers FA'}
              </span>
              {selectedMatch.categoryName && <Tag color="purple" style={{ margin: 0 }}>{selectedMatch.categoryName}</Tag>}
              {selectedMatch.isLive && !selectedMatch.ended ? (
                <Tag color="red" style={{ margin: 0 }}>LIVE {computeLiveClock(selectedMatch, nowMs)}</Tag>
              ) : (
                <Tag color="default" style={{ margin: 0 }}>FULL TIME</Tag>
              )}
            </div>
          ) : null
        }
      >
        {selectedMatch && (
          <Spin spinning={loadingDetails}>
            <div className="public-match-modal-banner">
              <div className="modal-score-row">
                <span className="modal-team">
                  {selectedMatch.isHomeMatch ? 'Pioneers FA' : selectedMatch.opponentName}
                </span>
                <span className="modal-score-badge">
                  {selectedMatch.homeTeamScore} - {selectedMatch.awayTeamScore}
                </span>
                <span className="modal-team">
                  {selectedMatch.isHomeMatch ? selectedMatch.opponentName : 'Pioneers FA'}
                </span>
              </div>
              <div className="modal-meta-row">
                <span><CalendarOutlined /> {formatMatchDate(selectedMatch.date)}</span>
                <span><EnvironmentOutlined /> {selectedMatch.venue}</span>
                <span><TrophyOutlined /> {selectedMatch.type}</span>
              </div>
            </div>

            <div className="public-match-modal-grid">
              <div className="modal-panel">
                <h4><HistoryOutlined /> Match Timeline</h4>
                {timeline.length === 0 ? (
                  <p className="modal-empty-text">No match events recorded yet.</p>
                ) : (
                  <div className="modal-timeline-list">
                    {timeline.map((evt, idx) => (
                      <div key={idx} className="modal-timeline-item">
                        <Tag color={getTimelineTagColor(evt)} style={{ margin: 0, minWidth: 44, textAlign: 'center' }}>
                          {evt.matchTime}&apos;
                        </Tag>
                        <span>{getTimelineIcon(evt)}</span>
                        <span>{evt.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="modal-panel">
                <h4><TeamOutlined /> Starting XI</h4>
                {lineup.length === 0 ? (
                  <p className="modal-empty-text">Lineup not published for this fixture.</p>
                ) : (
                  <div className="modal-lineup-list">
                    {lineup.map((p) => (
                      <div key={p.id} className="modal-lineup-item">
                        <span className="lineup-jersey">#{p.jerseyNumber || '—'}</span>
                        <span className="lineup-name">{p.firstName} {p.lastName}</span>
                        {p.position && <Tag color="geekblue" style={{ margin: 0, fontSize: 11 }}>{p.position}</Tag>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Spin>
        )}
      </Modal>
    </section>
  );
};
