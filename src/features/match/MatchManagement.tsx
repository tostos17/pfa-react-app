import React, { useState, useEffect } from 'react';
import {
    Table, Card, Tag, Select, Button, Space, Typography, message,
    Modal, Form, Input, Row, Col, DatePicker, TimePicker, Badge, Tabs, Drawer, InputNumber, Divider, Transfer, Upload, Spin, Segmented, Grid, Checkbox, Popconfirm
} from 'antd';
import {
    PlusOutlined, TrophyOutlined, PlayCircleOutlined, CheckCircleOutlined,
    VideoCameraOutlined, EnvironmentOutlined, CalendarOutlined, TeamOutlined,
    UploadOutlined, HistoryOutlined, SwapOutlined, MinusOutlined, PauseCircleOutlined,
    EyeOutlined, CloseCircleOutlined, EditOutlined, DeleteOutlined
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { apiClient } from '../../config/axios';
import { useCentre } from '../../context/CentreContext';
import './MatchManagement.scss';

const { Text, Title } = Typography;
const { Option, OptGroup } = Select;
const { useBreakpoint } = Grid;

const getTimelineEventMeta = (evt: any): { icon: string; color: string } => {
    const type = String(evt?.type || '').toUpperCase();
    const desc = String(evt?.description || '');
    if (type === 'GOAL') return { icon: '⚽', color: 'orange' };
    if (type === 'SUBSTITUTION') return { icon: '🔄', color: 'blue' };
    if (type === 'CARD_YELLOW') return { icon: '🟨', color: 'gold' };
    if (type === 'CARD_RED') return { icon: '🟥', color: 'red' };
    if (type === 'CORNER') return { icon: '🚩', color: 'geekblue' };
    if (type === 'FREEKICK') return { icon: '🦶', color: 'cyan' };
    if (type === 'SHOT_ON_TARGET') return { icon: '🎯', color: 'green' };
    if (type === 'MISSED_CHANCE') return { icon: '💨', color: 'gold' };
    if (type === 'MISSED_PENALTY') return { icon: '🚫', color: 'magenta' };
    if (type === 'SAVE') return { icon: '🧤', color: 'purple' };
    if (desc === 'Goal Conceded') return { icon: '🥅', color: 'red' };
    if (desc === 'Opponent Goal Disallowed') return { icon: '❌', color: 'volcano' };
    return { icon: 'ℹ️', color: 'default' };
};

// Models matching backend MatchResponseDTO
interface MatchResponseDTO {
    id: number;
    categoryName: string;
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
    homeTeamPenaltyScore?: number;
    awayTeamPenaltyScore?: number;
    type: 'FRIENDLY' | 'COMPETITIVE';
    halfDuration: number;
    photoUrls: string[];
    videoUrls: string[];
    startingLineupPlayerIds: number[];
    status?: string;
    currentHalfStart?: string;
}

interface Player {
    id: number;
    firstName: string;
    lastName: string;
    jerseyNumber?: number;
    status?: string;
}

const getLiveMatchTime = (match: any): string => {
    if (!match) return '0';
    if (match.status === 'SCHEDULED') return '0';
    if (match.status === 'HALFTIME') return 'HT';
    if (match.status === 'COMPLETED') return 'FT';

    if (!match.currentHalfStart) return '0';

    const start = new Date(match.currentHalfStart).getTime();
    const now = Date.now();
    const elapsedSeconds = Math.max(0, Math.floor((now - start) / 1000));
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);

    const halfDur = match.halfDuration || 45;

    if (match.status === 'FIRST_HALF') {
        if (elapsedMinutes > halfDur) {
            return `${halfDur} + ${elapsedMinutes - halfDur}`;
        }
        return String(elapsedMinutes || 1);
    }

    if (match.status === 'SECOND_HALF') {
        if (elapsedMinutes > halfDur) {
            return `${halfDur * 2} + ${elapsedMinutes - halfDur}`;
        }
        return String(halfDur + elapsedMinutes);
    }

    return '0';
};

export const MatchManagement: React.FC = () => {
    const { centres } = useCentre();
    const [matches, setMatches] = useState<MatchResponseDTO[]>([]);
    const [players, setPlayers] = useState<Player[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [activeTab, setActiveTab] = useState<string>('scheduled');

    // Modals / Drawers State
    const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
    const [isLiveControlOpen, setIsLiveControlOpen] = useState<boolean>(false);
    const [selectedMatch, setSelectedMatch] = useState<MatchResponseDTO | null>(null);
    const [submitting, setSubmitting] = useState<boolean>(false);

    // Live Tracking States
    const [lineupTargetKeys, setLineupTargetKeys] = useState<string[]>([]);
    const [eventTime, setEventTime] = useState<string>('1');

    // Backend API Integrations
    const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
    const [lineupPlayers, setLineupPlayers] = useState<any[]>([]);
    const [activePitchPlayers, setActivePitchPlayers] = useState<any[]>([]);
    const [substitutedOutIds, setSubstitutedOutIds] = useState<number[]>([]);
    const [timelineEvents, setTimelineEvents] = useState<any[]>([]);
    const [loadingTimeline, setLoadingTimeline] = useState<boolean>(false);

    // Media modal states
    const [selectedMatchForMedia, setSelectedMatchForMedia] = useState<MatchResponseDTO | null>(null);
    const [isMediaModalOpen, setIsMediaModalOpen] = useState<boolean>(false);
    const [uploadingMedia, setUploadingMedia] = useState<boolean>(false);

    // Completed Match Details states
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
    const [selectedMatchForDetails, setSelectedMatchForDetails] = useState<MatchResponseDTO | null>(null);
    const [detailTimeline, setDetailTimeline] = useState<any[]>([]);
    const [detailLineup, setDetailLineup] = useState<any[]>([]);
    const [loadingDetails, setLoadingDetails] = useState<boolean>(false);

    // Submitting goal/substitution forms state
    const [submittingGoal, setSubmittingGoal] = useState<boolean>(false);
    const [submittingSub, setSubmittingSub] = useState<boolean>(false);
    const [goalMode, setGoalMode] = useState<'SCORED' | 'CONCEDED'>('SCORED');
    const [goalScorerId, setGoalScorerId] = useState<number | null>(null);
    const [goalAssistId, setGoalAssistId] = useState<number | null>(null);
    const [goalType, setGoalType] = useState<'REGULAR' | 'PENALTY' | 'FREEKICK' | 'OWN_GOAL'>('REGULAR');
    const [subPlayerInId, setSubPlayerInId] = useState<number | null>(null);
    const [subPlayerOutId, setSubPlayerOutId] = useState<number | null>(null);
    const [liveControlTab, setLiveControlTab] = useState<string>('updates');

    const screens = useBreakpoint();
    const isMobile = !screens.md;

    // Incident logging states
    const [incidentType, setIncidentType] = useState<string>('YELLOW_CARD');
    const [incidentTeam, setIncidentTeam] = useState<string>('HOME');
    const [incidentPlayerId, setIncidentPlayerId] = useState<number | null>(null);
    const [submittingIncident, setSubmittingIncident] = useState<boolean>(false);
    const [tickerTime, setTickerTime] = useState<string>('0');

    // Post-match entry states (for matches not updated live)
    const [goalUpdateScore, setGoalUpdateScore] = useState<boolean>(true);
    const [isOfflineResultModalOpen, setIsOfflineResultModalOpen] = useState<boolean>(false);
    const [offlineResultMatch, setOfflineResultMatch] = useState<MatchResponseDTO | null>(null);
    const [offlineHomeScore, setOfflineHomeScore] = useState<number>(0);
    const [offlineAwayScore, setOfflineAwayScore] = useState<number>(0);
    const [offlineHalfDuration, setOfflineHalfDuration] = useState<number>(45);
    const [submittingOfflineResult, setSubmittingOfflineResult] = useState<boolean>(false);
    const [editHomeScore, setEditHomeScore] = useState<number>(0);
    const [editAwayScore, setEditAwayScore] = useState<number>(0);
    const [editHomePenScore, setEditHomePenScore] = useState<number>(0);
    const [editAwayPenScore, setEditAwayPenScore] = useState<number>(0);
    const [savingDirectScore, setSavingDirectScore] = useState<boolean>(false);
    const [deletingEventKey, setDeletingEventKey] = useState<string | null>(null);

    const [form] = Form.useForm();

    useEffect(() => {
        fetchMatches();
        fetchAcademyRoster();
        fetchCategories();
    }, []);

    useEffect(() => {
        if (!selectedMatch) return;
        setEditHomeScore(Number(selectedMatch.homeTeamScore || 0));
        setEditAwayScore(Number(selectedMatch.awayTeamScore || 0));
        setEditHomePenScore(Number(selectedMatch.homeTeamPenaltyScore || 0));
        setEditAwayPenScore(Number(selectedMatch.awayTeamPenaltyScore || 0));

        if (!selectedMatch.isLive) {
            setTickerTime(selectedMatch.ended ? 'FT' : '0');
            return;
        }

        const updateTimer = () => {
            const timeStr = getLiveMatchTime(selectedMatch);
            setTickerTime(timeStr);
            if (timeStr !== 'HT' && timeStr !== 'FT' && timeStr !== '0') {
                setEventTime(timeStr);
            }
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [selectedMatch]);

    const fetchMatches = async () => {
        setLoading(true);
        try {
            const response = await apiClient.get<any>('/matches');
            const data = response.data;

            // Check if response data is directly an array, or wrapped inside an object (like Spring Page)
            if (Array.isArray(data)) {
                setMatches(data);
            } else if (data && Array.isArray(data.content)) {
                setMatches(data.content); // Handles Pageable / Page<MatchResponseDTO>
            } else if (data && data.body && Array.isArray(data.body)) {
                setMatches(data.body);
            } else if (data && data.body && Array.isArray(data.body.content)) {
                setMatches(data.body.content);
            } else {
                setMatches([]); // Safety fallback
                console.error("Unexpected backend response structural signature:", response.data);
            }
        } catch (err) {
            message.error("Failed to load match schedules.");
            setMatches([]); // Clear state on exception
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await apiClient.get<any>('/matches/categories');
            if (Array.isArray(res.data)) {
                setCategories(res.data);
            } else if (res.data && typeof res.data === 'object' && Array.isArray((res.data as any).body)) {
                setCategories((res.data as any).body);
            } else {
                setCategories([]);
            }
        } catch (err) {
            console.error("Failed to load category database entries.");
            setCategories([]);
        }
    };

    const fetchTimeline = async (matchId: number) => {
        setLoadingTimeline(true);
        try {
            const res = await apiClient.get<any>(`/matches/${matchId}/timeline`);
            const data = res.data;
            if (data && Array.isArray(data.timeline)) {
                setTimelineEvents(data.timeline);
            } else if (data && data.body && Array.isArray(data.body.timeline)) {
                setTimelineEvents(data.body.timeline);
            } else {
                setTimelineEvents([]);
            }
        } catch (err) {
            console.error("Failed to load match timeline events.");
            setTimelineEvents([]);
        } finally {
            setLoadingTimeline(false);
        }
    };

    const fetchLineupDetails = async (matchId: number) => {
        try {
            const res = await apiClient.get<any>(`/matches/${matchId}/lineup/details`);
            let loaded: any[] = [];
            if (Array.isArray(res.data)) {
                loaded = res.data;
            } else if (res.data && typeof res.data === 'object' && Array.isArray((res.data as any).body)) {
                loaded = (res.data as any).body;
            }
            setLineupPlayers(loaded);
            if (loaded.length > 0) {
                setLineupTargetKeys(loaded.map((p: any) => String(p.id)));
            }
        } catch (err) {
            console.error("Failed to fetch starting lineup squad details.");
            setLineupPlayers([]);
        }
    };

    const fetchActiveLineup = async (matchId: number) => {
        try {
            const res = await apiClient.get<any>(`/matches/${matchId}/lineup/active`);
            const data = res.data?.body || res.data;
            if (data && Array.isArray(data.onPitchPlayers)) {
                setActivePitchPlayers(data.onPitchPlayers);
                setSubstitutedOutIds(
                    Array.isArray(data.substitutedOutPlayerIds)
                        ? data.substitutedOutPlayerIds.map((id: any) => Number(id))
                        : []
                );
            } else {
                setActivePitchPlayers([]);
                setSubstitutedOutIds([]);
            }
        } catch (err) {
            console.error("Failed to fetch active on-pitch lineup details.");
            setActivePitchPlayers([]);
            setSubstitutedOutIds([]);
        }
    };

    const fetchAcademyRoster = async () => {
        try {
            const response = await apiClient.get<any>('/players');
            const data = response.data;
            if (Array.isArray(data)) {
                setPlayers(data);
            } else if (data && Array.isArray(data.content)) {
                setPlayers(data.content); // Extracts the array from Page<Player>
            } else if (data && data.body && Array.isArray(data.body)) {
                setPlayers(data.body);
            } else if (data && data.body && Array.isArray(data.body.content)) {
                setPlayers(data.body.content); // Extracts the array from ApiResponse<Page<Player>>
            } else {
                setPlayers([]); // Safety fallback
                console.error("Unexpected backend player response signature:", response.data);
            }
        } catch (err) {
            console.error("Failed to load team roster for lineup options.");
            setPlayers([]); // Clear state on exception to prevent map errors
        }
    };

    // Filter schedules based on standard match states
    const filteredMatches = matches.filter(m => {
        if (activeTab === 'live') return m.isLive && !m.ended;
        if (activeTab === 'completed') return m.ended;
        return !m.started && !m.ended; // Scheduled
    });

    // Action: Create Match Schedule
    const handleCreateMatch = async (values: any) => {
        setSubmitting(true);
        try {
            const payload: Record<string, any> = {
                opponentName: values.opponentName,
                date: values.date.format('YYYY-MM-DD'),
                time: values.time.format('HH:mm:ss'),
                venue: values.venue,
                isHomeMatch: values.matchLocation === 'home',
                isAwayMatch: values.matchLocation === 'away',
                type: values.type,
                categoryId: values.categoryId,
                centreId: values.centreId ?? null
            };
            if (values.halfDuration !== undefined && values.halfDuration !== null && values.halfDuration !== '') {
                payload.halfDuration = Number(values.halfDuration);
            }

            await apiClient.post('/matches', payload);
            message.success("Match schedule listed successfully!");
            setIsCreateModalOpen(false);
            form.resetFields();
            fetchMatches();
        } catch (err) {
            message.error("Failed to register match schedule.");
        } finally {
            setSubmitting(false);
        }
    };

    // Action: Kick Off Match Live
    const handleStartMatch = async (matchId: number) => {
        try {
            const response = await apiClient.post<MatchResponseDTO>(`/matches/${matchId}/start`);
            message.success("Match is now LIVE!");
            fetchMatches();
            openLiveControlRoom(response.data);
        } catch (err) {
            message.error("Could not trigger kickoff.");
        }
    };

    // Action: Cancel Scheduled Match
    const handleCancelMatch = async (matchId: number) => {
        Modal.confirm({
            title: 'Are you sure you want to cancel this match?',
            content: 'This action is irreversible and will archive the fixture as Cancelled.',
            okText: 'Yes, Cancel Match',
            okType: 'danger',
            cancelText: 'No, Keep Scheduled',
            onOk: async () => {
                try {
                    await apiClient.post(`/matches/${matchId}/cancel`);
                    message.success("Match cancelled successfully.");
                    fetchMatches();
                } catch (err) {
                    message.error("Failed to cancel match.");
                }
            }
        });
    };

    // Action: Conclude Full-Time
    const handleEndMatch = async (matchId: number) => {
        try {
            await apiClient.post(`/matches/${matchId}/end`);
            message.success("Match finalized. Full-time metrics archived.");
            setIsLiveControlOpen(false);
            fetchMatches();
        } catch (err) {
            message.error("Could not conclude match.");
        }
    };

    // Live Control Room / Post-Match Editor Operations
    const openLiveControlRoom = (match: MatchResponseDTO) => {
        const isPostMatch = Boolean(match.ended && !match.isLive);
        setSelectedMatch(match);
        setGoalMode('SCORED');
        setGoalType('REGULAR');
        setGoalScorerId(null);
        setGoalAssistId(null);
        setGoalUpdateScore(!isPostMatch);
        setSubPlayerInId(null);
        setSubPlayerOutId(null);
        setIncidentPlayerId(null);
        setEventTime(isPostMatch ? '1' : getLiveMatchTime(match) !== 'HT' && getLiveMatchTime(match) !== 'FT' ? getLiveMatchTime(match) : '1');
        setLiveControlTab('updates');
        setLineupTargetKeys(match.startingLineupPlayerIds?.map(String) || []);
        setActivePitchPlayers([]);
        setSubstitutedOutIds([]);
        setIsLiveControlOpen(true);
        fetchTimeline(match.id);
        fetchLineupDetails(match.id);
        fetchActiveLineup(match.id);
    };

    const openOfflineResultModal = (match: MatchResponseDTO) => {
        setOfflineResultMatch(match);
        setOfflineHomeScore(Number(match.homeTeamScore || 0));
        setOfflineAwayScore(Number(match.awayTeamScore || 0));
        setOfflineHalfDuration(Number(match.halfDuration || 45));
        setIsOfflineResultModalOpen(true);
    };

    const handleFinalizeOfflineResult = async (openEditorAfter: boolean) => {
        if (!offlineResultMatch) return;
        setSubmittingOfflineResult(true);
        try {
            const res = await apiClient.post<any>(`/matches/${offlineResultMatch.id}/finalize`, {
                homeTeamScore: offlineHomeScore,
                awayTeamScore: offlineAwayScore,
                halfDuration: offlineHalfDuration,
            });
            const updatedMatch: MatchResponseDTO = res.data?.body || res.data;
            message.success('Match result saved and marked as concluded.');
            setIsOfflineResultModalOpen(false);
            setOfflineResultMatch(null);
            await fetchMatches();
            setActiveTab('completed');
            if (openEditorAfter) {
                openLiveControlRoom(updatedMatch);
            }
        } catch (err: any) {
            message.error(err?.response?.data?.message || 'Failed to save match result.');
        } finally {
            setSubmittingOfflineResult(false);
        }
    };

    const handleSaveDirectScore = async () => {
        if (!selectedMatch) return;
        setSavingDirectScore(true);
        try {
            const isPostMatch = Boolean(selectedMatch.ended && !selectedMatch.isLive);
            const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/score`, {
                homeTeamScore: editHomeScore,
                awayTeamScore: editAwayScore,
                matchTime: eventTime || 'FT',
                logEvent: !isPostMatch,
            });
            let updated: MatchResponseDTO = res.data?.body || res.data;

            if (isPostMatch && selectedMatch.type === 'COMPETITIVE') {
                const penRes = await apiClient.post<any>(
                    `/matches/${selectedMatch.id}/penalty-shootout`,
                    {
                        homePenalties: editHomePenScore,
                        awayPenalties: editAwayPenScore,
                    }
                );
                updated = penRes.data?.body || penRes.data;
            }

            setSelectedMatch(updated);
            fetchMatches();
            if (!isPostMatch) {
                fetchTimeline(selectedMatch.id);
            }
            message.success('Final score updated successfully!');
        } catch (err: any) {
            message.error(err?.response?.data?.message || 'Failed to update final score.');
        } finally {
            setSavingDirectScore(false);
        }
    };

    const handleDeleteTimelineEvent = async (evt: any) => {
        if (!selectedMatch || !evt?.eventSource || !evt?.eventId) return;
        const key = `${evt.eventSource}-${evt.eventId}`;
        setDeletingEventKey(key);
        try {
            const res = await apiClient.delete<any>(
                `/matches/${selectedMatch.id}/timeline/${evt.eventSource}/${evt.eventId}`
            );
            const updated: MatchResponseDTO = res.data?.body || res.data;
            setSelectedMatch(updated);
            await Promise.all([
                fetchTimeline(selectedMatch.id),
                fetchActiveLineup(selectedMatch.id),
            ]);
            fetchMatches();
            message.success('Timeline event removed.');
        } catch (err: any) {
            message.error(err?.response?.data?.message || 'Failed to remove timeline event.');
        } finally {
            setDeletingEventKey(null);
        }
    };

    const openLineupConfigurator = (match: MatchResponseDTO) => {
        setSelectedMatch(match);
        setLineupTargetKeys(match.startingLineupPlayerIds?.map(String) || []);
        setActivePitchPlayers([]);
        setSubstitutedOutIds([]);
        setIsLiveControlOpen(true);
        fetchLineupDetails(match.id);
        setTimelineEvents([]);
    };

    const handleUpdateLineup = async () => {
        if (!selectedMatch) return;
        try {
            const playerIds = lineupTargetKeys.map(Number);
            const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/lineup`, playerIds);
            setSelectedMatch(res.data?.body || res.data);
            await Promise.all([
                fetchLineupDetails(selectedMatch.id),
                fetchActiveLineup(selectedMatch.id)
            ]);
            message.success("Starting XI updated successfully!");
        } catch (err) {
            message.error("Failed to commit lineup configuration.");
        }
    };

    const handleModifyScore = async (homeScore: number, awayScore: number) => {
        if (!selectedMatch) return;
        try {
            const isPostMatch = Boolean(selectedMatch.ended && !selectedMatch.isLive);
            const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/score`, {
                homeTeamScore: homeScore,
                awayTeamScore: awayScore,
                matchTime: eventTime || tickerTime,
                logEvent: !isPostMatch
            });
            setSelectedMatch(res.data?.body || res.data);
            fetchTimeline(selectedMatch.id);
            fetchMatches();
            message.success("Scoreboard updated successfully!");
        } catch (err) {
            message.error("Failed to update scoreboard.");
        }
    };

    const handleLogGoalConceded = async () => {
        if (!selectedMatch) return;
        setSubmittingGoal(true);
        try {
            const nextHome = selectedMatch.isHomeMatch
                ? selectedMatch.homeTeamScore
                : selectedMatch.homeTeamScore + 1;
            const nextAway = selectedMatch.isHomeMatch
                ? selectedMatch.awayTeamScore + 1
                : selectedMatch.awayTeamScore;

            const minute = eventTime || tickerTime || '0';
            const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/score`, {
                homeTeamScore: nextHome,
                awayTeamScore: nextAway,
                matchTime: minute
            });
            setSelectedMatch(res.data?.body || res.data);
            fetchTimeline(selectedMatch.id);
            fetchMatches();
            message.success(`Goal conceded logged at ${minute}'.`);
        } catch (err) {
            message.error("Failed to log goal conceded.");
        } finally {
            setSubmittingGoal(false);
        }
    };

    const handleDisallowOpponentGoal = async () => {
        if (!selectedMatch) return;
        const currentOpponentScore = selectedMatch.isHomeMatch
            ? selectedMatch.awayTeamScore
            : selectedMatch.homeTeamScore;
        if (currentOpponentScore <= 0) return;

        setSubmittingGoal(true);
        try {
            const nextHome = selectedMatch.isHomeMatch
                ? selectedMatch.homeTeamScore
                : Math.max(0, selectedMatch.homeTeamScore - 1);
            const nextAway = selectedMatch.isHomeMatch
                ? Math.max(0, selectedMatch.awayTeamScore - 1)
                : selectedMatch.awayTeamScore;

            const minute = eventTime || tickerTime || '0';
            const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/score`, {
                homeTeamScore: nextHome,
                awayTeamScore: nextAway,
                matchTime: minute
            });
            setSelectedMatch(res.data?.body || res.data);
            fetchTimeline(selectedMatch.id);
            fetchMatches();
            message.info(`Opponent goal disallowed at ${minute}'.`);
        } catch (err) {
            message.error("Failed to update opponent score.");
        } finally {
            setSubmittingGoal(false);
        }
    };

    const handleLogDetailedGoal = async () => {
        if (!selectedMatch) return;
        if (!goalScorerId) {
            message.warning("A player must be chosen to record a goal scorer event.");
            return;
        }
        if (goalAssistId && goalType !== 'OWN_GOAL' && Number(goalAssistId) === Number(goalScorerId)) {
            message.warning("Assist player cannot be the same as the goal scorer.");
            return;
        }
        setSubmittingGoal(true);
        try {
            const isPostMatch = Boolean(selectedMatch.ended && !selectedMatch.isLive);
            const shouldUpdateScore = isPostMatch ? goalUpdateScore : true;
            let url = `/matches/${selectedMatch.id}/goals?scorerPlayerId=${goalScorerId}&updateScore=${shouldUpdateScore}`;
            const validAssistId = goalType !== 'OWN_GOAL' && goalAssistId ? goalAssistId : undefined;
            if (validAssistId) {
                url += `&assistPlayerId=${validAssistId}`;
            }
            await apiClient.post(url, {
                matchTime: eventTime || tickerTime || '0',
                isOwnGoal: goalType === 'OWN_GOAL',
                isPenalty: goalType === 'PENALTY',
                isFreekick: goalType === 'FREEKICK',
                updateScore: shouldUpdateScore,
                ...(validAssistId ? { assistPlayerId: validAssistId } : {})
            });
            message.success("Goal recorded successfully!");
            
            // Reload match score and timeline
            const res = await apiClient.get<any>(`/matches/${selectedMatch.id}`);
            setSelectedMatch(res.data?.body || res.data);
            fetchTimeline(selectedMatch.id);
            fetchMatches();
            
            // Reset input values
            setGoalScorerId(null);
            setGoalAssistId(null);
            setGoalType('REGULAR');
        } catch (err) {
            message.error("Failed to log goal scorer transaction.");
        } finally {
            setSubmittingGoal(false);
        }
    };

    const handleLogSubstitution = async () => {
        if (!selectedMatch) return;
        if (!subPlayerOutId || !subPlayerInId) {
            message.warning("Both incoming and outgoing squad players must be chosen.");
            return;
        }
        setSubmittingSub(true);
        try {
            await apiClient.post(`/matches/${selectedMatch.id}/substitutions?playerInId=${subPlayerInId}&playerOutId=${subPlayerOutId}`, {
                matchTime: eventTime
            });
            message.success("Substitution recorded successfully!");

            // Reload match, timeline, and active on-pitch squad
            const res = await apiClient.get<any>(`/matches/${selectedMatch.id}`);
            setSelectedMatch(res.data?.body || res.data);
            await Promise.all([
                fetchTimeline(selectedMatch.id),
                fetchLineupDetails(selectedMatch.id),
                fetchActiveLineup(selectedMatch.id)
            ]);
            fetchMatches();

            // Clear stale player selections if the subbed-off player was selected
            if (goalScorerId === subPlayerOutId) setGoalScorerId(null);
            if (goalAssistId === subPlayerOutId) setGoalAssistId(null);
            if (incidentPlayerId === subPlayerOutId) setIncidentPlayerId(null);

            // Reset inputs
            setSubPlayerInId(null);
            setSubPlayerOutId(null);
        } catch (err) {
            message.error("Failed to commit substitution event.");
        } finally {
            setSubmittingSub(false);
        }
    };

    const handleLogIncident = async () => {
        if (!selectedMatch) return;
        setSubmittingIncident(true);
        try {
            const minute = eventTime || tickerTime || '0';
            if (incidentType === 'YELLOW_CARD' || incidentType === 'RED_CARD') {
                const card = incidentType === 'YELLOW_CARD' ? 'YELLOW' : 'RED';
                let url = `/matches/${selectedMatch.id}/cards?cardType=${card}&team=${incidentTeam}&matchTime=${encodeURIComponent(minute)}`;
                if (incidentPlayerId && incidentTeam === 'HOME') {
                    url += `&playerId=${incidentPlayerId}`;
                }
                await apiClient.post(url);
                message.success(`${card === 'YELLOW' ? 'Yellow' : 'Red'} card logged successfully!`);
            } else if (incidentType === 'CORNER') {
                let url = `/matches/${selectedMatch.id}/corners?team=${incidentTeam}&matchTime=${encodeURIComponent(minute)}`;
                if (incidentPlayerId && incidentTeam === 'HOME') {
                    url += `&takerPlayerId=${incidentPlayerId}`;
                }
                await apiClient.post(url);
                message.success("Corner kick logged successfully!");
            } else if (incidentType === 'FREEKICK') {
                let url = `/matches/${selectedMatch.id}/freekicks?team=${incidentTeam}&matchTime=${encodeURIComponent(minute)}`;
                if (incidentPlayerId && incidentTeam === 'HOME') {
                    url += `&takerPlayerId=${incidentPlayerId}`;
                }
                await apiClient.post(url);
                message.success("Freekick logged successfully!");
            } else if (
                incidentType === 'MISSED_PENALTY' ||
                incidentType === 'MISSED_CHANCE' ||
                incidentType === 'SHOT_ON_TARGET' ||
                incidentType === 'SAVE'
            ) {
                const payload: Record<string, any> = {
                    eventType: incidentType,
                    team: incidentTeam,
                    matchTime: minute
                };
                if (incidentPlayerId && incidentTeam === 'HOME') {
                    payload.playerId = incidentPlayerId;
                }
                        await apiClient.post(`/matches/${selectedMatch.id}/events`, payload);
                const labelMap: Record<string, string> = {
                    MISSED_PENALTY: 'Missed penalty',
                    MISSED_CHANCE: 'Missed chance',
                    SHOT_ON_TARGET: 'Shot on target',
                    SAVE: 'Save'
                };
                message.success(`${labelMap[incidentType]} logged successfully!`);
            }
            
            // Reload match and timeline
            fetchTimeline(selectedMatch.id);
            
            // Reset player input
            setIncidentPlayerId(null);
        } catch (err) {
            message.error("Failed to record incident.");
        } finally {
            setSubmittingIncident(false);
        }
    };

    const handleHalftime = async () => {
        if (!selectedMatch) return;
        try {
            const res = await apiClient.post<any>(`/matches/${selectedMatch.id}/halftime`);
            setSelectedMatch(res.data?.body || res.data);
            fetchTimeline(selectedMatch.id);
            fetchMatches();
            message.success("First half ended. Match is now at halftime.");
        } catch (err) {
            message.error("Failed to transition to halftime.");
        }
    };

    const handleStartSecondHalf = async () => {
        if (!selectedMatch) return;
        try {
            const res = await apiClient.post<any>(`/matches/${selectedMatch.id}/start-second-half`);
            setSelectedMatch(res.data?.body || res.data);
            fetchTimeline(selectedMatch.id);
            fetchMatches();
            message.success("Second half kicked off!");
        } catch (err) {
            message.error("Failed to start second half.");
        }
    };

    const handleUploadMedia = async (file: File, type: 'photo' | 'video') => {
        if (!selectedMatchForMedia) return;
        setUploadingMedia(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('type', type);

            const res = await apiClient.post<any>(`/matches/${selectedMatchForMedia.id}/media`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            setSelectedMatchForMedia(res.data?.body || res.data);
            fetchMatches();
            message.success(`${type === 'video' ? 'Video' : 'Photo'} asset uploaded successfully!`);
        } catch (err) {
            message.error("Failed to upload media file.");
        } finally {
            setUploadingMedia(false);
        }
    };

    const handleOpenDetails = async (match: MatchResponseDTO) => {
        setSelectedMatchForDetails(match);
        setIsDetailsModalOpen(true);
        setLoadingDetails(true);
        setDetailTimeline([]);
        setDetailLineup([]);
        try {
            const timelineRes = await apiClient.get<any>(`/matches/${match.id}/timeline`);
            const tData = timelineRes.data?.body?.timeline || timelineRes.data?.timeline || [];
            setDetailTimeline(tData);

            const lineupRes = await apiClient.get<any>(`/matches/${match.id}/lineup/details`);
            const lData = lineupRes.data?.body || lineupRes.data || [];
            setDetailLineup(lData);
        } catch (err) {
            console.error("Failed to load match detail subsets.", err);
            message.error("Failed to load match details.");
        } finally {
            setLoadingDetails(false);
        }
    };

    const columns: ColumnsType<MatchResponseDTO> = [
        {
            title: 'Fixture Info',
            key: 'fixture',
            render: (_, record) => (
                <Space direction="vertical" size={2}>
                    <Text strong style={{ fontSize: '15px' }}>
                        {record.isHomeMatch ? 'PFA Academy' : record.opponentName} <span style={{ color: '#ff4d4f' }}>vs</span> {record.isHomeMatch ? record.opponentName : 'PFA Academy'}
                    </Text>
                    <Space size="middle" style={{ fontSize: '12px', color: '#8c8c8c' }}>
                        <span><CalendarOutlined /> {record.date} @ {record.time}</span>
                        <span><EnvironmentOutlined /> {record.venue}</span>
                    </Space>
                </Space>
            )
        },
        {
            title: 'Category',
            dataIndex: 'categoryName',
            key: 'categoryName',
            render: (cat: string | null) => cat ? <Tag color="purple">{cat}</Tag> : <Text type="secondary">—</Text>
        },
        {
            title: 'Type',
            dataIndex: 'type',
            key: 'type',
            render: (type) => <Tag color={type === 'COMPETITIVE' ? 'volcano' : 'blue'}>{type}</Tag>
        },
        {
            title: 'Scoreboard',
            key: 'score',
            align: 'center',
            render: (_, record) => (
                record.started ? (
                    <div style={{ background: '#f5f5f5', padding: '4px 12px', borderRadius: '6px', display: 'inline-block', fontWeight: 'bold', fontSize: '16px' }}>
                        {record.homeTeamScore} - {record.awayTeamScore}
                    </div>
                ) : <Tag>Scheduled</Tag>
            )
        },
        {
            title: 'Status',
            key: 'status',
            render: (_, record) => {
                if (record.status === 'CANCELLED') return <Badge status="error" text="Cancelled" />;
                if (record.ended) return <Badge status="default" text="Concluded" />;
                if (record.isLive) return <Badge status="processing" text="LIVE" />;
                return <Badge status="warning" text="Pending K.O" />;
            }
        },
        {
            title: 'Actions',
            key: 'actions',
            align: 'right',
            render: (_, record) => (
                <Space>
                    {!record.started && !record.ended && record.status !== 'CANCELLED' && (
                        <>
                            <Button icon={<TeamOutlined />} type="default" onClick={() => openLineupConfigurator(record)}>
                                Set Starting XI
                            </Button>
                            <Button type="primary" ghost icon={<PlayCircleOutlined />} onClick={() => handleStartMatch(record.id)}>
                                Kickoff Live
                            </Button>
                            <Button icon={<EditOutlined />} onClick={() => openOfflineResultModal(record)}>
                                Enter Result
                            </Button>
                            <Button type="text" danger icon={<CloseCircleOutlined />} onClick={() => handleCancelMatch(record.id)}>
                                Cancel Match
                            </Button>
                        </>
                    )}
                    {record.isLive && (
                        <Button type="primary" danger icon={<TrophyOutlined />} onClick={() => openLiveControlRoom(record)}>
                            Control Room
                        </Button>
                    )}
                    {record.ended && record.status !== 'CANCELLED' && (
                        <Space>
                            <Button
                                icon={<EditOutlined />}
                                type="primary"
                                onClick={() => openLiveControlRoom(record)}
                            >
                                Edit Details
                            </Button>
                            <Button 
                                icon={<EyeOutlined />} 
                                type="primary"
                                ghost
                                onClick={() => handleOpenDetails(record)}
                            >
                                View Details
                            </Button>
                            <Button 
                                icon={<VideoCameraOutlined />} 
                                type="default"
                                onClick={() => {
                                    setSelectedMatchForMedia(record);
                                    setIsMediaModalOpen(true);
                                }}
                            >
                                Media Center
                            </Button>
                        </Space>
                    )}
                </Space>
            )
        }
    ];

    return (
        <div className="match-management-page">
            <div className="match-page-header">
                <div>
                    <Title level={2} className="match-page-title">Match Center</Title>
                    <Text type="secondary">Manage academy fixtures, team selection configurations, and execute dynamic real-time event updates.</Text>
                </div>
                <Button type="primary" size="large" className="schedule-match-btn" icon={<PlusOutlined />} onClick={() => setIsCreateModalOpen(true)}>
                    Schedule New Match
                </Button>
            </div>

            <Card>
                <Tabs activeKey={activeTab} onChange={setActiveTab} style={{ marginBottom: '16px' }}>
                    <Tabs.TabPane tab={<span>Scheduled Fixtures ({matches.filter(m => !m.started && !m.ended).length})</span>} key="scheduled" />
                    <Tabs.TabPane tab={<span>🔴 Live Match Tracker ({matches.filter(m => m.isLive && !m.ended).length})</span>} key="live" />
                    <Tabs.TabPane tab={<span>Completed Results ({matches.filter(m => m.ended).length})</span>} key="completed" />
                </Tabs>

                <Table
                    columns={columns}
                    dataSource={filteredMatches}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 10 }}
                />
            </Card>

            {/* MODAL: CREATE FIXTURE */}
            <Modal
                title="Schedule Academy Fixture"
                open={isCreateModalOpen}
                onCancel={() => setIsCreateModalOpen(false)}
                footer={null}
                width={isMobile ? '95%' : 600}
            >
                <Form form={form} layout="vertical" onFinish={handleCreateMatch} initialValues={{ type: 'FRIENDLY', matchLocation: 'home' }}>
                    <Row gutter={[16, 0]}>
                        <Col span={24}>
                            <Form.Item name="opponentName" label="Opponent Club Name" rules={[{ required: true, message: 'Please input opponent name' }]}>
                                <Input placeholder="e.g., Enyimba FC Academy" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                            <Form.Item name="categoryId" label="Academy Category/Age Group" rules={[{ required: true, message: 'Please select category' }]}>
                                <Select placeholder="Select age group (e.g. Under 15)">
                                    {Array.isArray(categories) && categories.map(cat => (
                                        <Option key={cat.id} value={cat.id}>{cat.name}</Option>
                                    ))}
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                            <Form.Item name="centreId" label="Training Centre (Optional)">
                                <Select allowClear placeholder="All Centres / Academy-Wide">
                                    {Array.isArray(centres) && centres.map(c => (
                                        <Option key={c.id} value={c.id}>{c.name}</Option>
                                    ))}
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                            <Form.Item name="date" label="Match Date" rules={[{ required: true, message: 'Select date' }]}>
                                <DatePicker style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                            <Form.Item name="time" label="Kick-off Time" rules={[{ required: true, message: 'Select time' }]}>
                                <TimePicker format="HH:mm" style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col span={24}>
                            <Form.Item name="venue" label="Ground Venue / Stadium Location" rules={[{ required: true, message: 'Please enter venue' }]}>
                                <Input placeholder="e.g., National Stadium Training Pitch, Lagos" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={8}>
                            <Form.Item name="type" label="Match Context">
                                <Select>
                                    <Option value="FRIENDLY">Friendly</Option>
                                    <Option value="COMPETITIVE">Competitive League</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={8}>
                            <Form.Item name="matchLocation" label="Ground Preference">
                                <Select>
                                    <Option value="home">Home Ground</Option>
                                    <Option value="away">Away Fixture</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={8}>
                            <Form.Item name="halfDuration" label="Half Duration (Mins)">
                                <InputNumber min={1} max={90} placeholder="Optional (45)" style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                    </Row>
                    <div style={{ textAlign: 'right', marginTop: '16px' }}>
                        <Space>
                            <Button onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
                            <Button type="primary" htmlType="submit" loading={submitting}>Publish Fixture</Button>
                        </Space>
                    </div>
                </Form>
            </Modal>

            {/* DRAWER: LIVE MATCH CONTROL ROOM / POST-MATCH EDITOR */}
            <Drawer
                className="live-match-drawer"
                title={
                    selectedMatch?.isLive
                        ? `Live Match: PFA vs ${selectedMatch?.opponentName}`
                        : selectedMatch?.ended
                            ? `Post-Match Details: PFA vs ${selectedMatch?.opponentName}`
                            : `Team Sheet: PFA vs ${selectedMatch?.opponentName}`
                }
                width={isMobile ? '100%' : 780}
                onClose={() => setIsLiveControlOpen(false)}
                open={isLiveControlOpen}
                extra={!isMobile && (selectedMatch?.isLive ? (
                    selectedMatch.status === 'FIRST_HALF' ? (
                        <Button type="primary" ghost danger icon={<PauseCircleOutlined />} onClick={handleHalftime}>
                            End 1st Half (Halftime)
                        </Button>
                    ) : selectedMatch.status === 'HALFTIME' ? (
                        <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStartSecondHalf}>
                            Start 2nd Half
                        </Button>
                    ) : selectedMatch.status === 'SECOND_HALF' ? (
                        <Button type="primary" danger icon={<CheckCircleOutlined />} onClick={() => selectedMatch && handleEndMatch(selectedMatch.id)}>
                            Finalize Full-Time
                        </Button>
                    ) : (
                        <Tag color="default">Concluded</Tag>
                    )
                ) : selectedMatch?.ended ? (
                    <Tag color="gold">Post-Match Entry</Tag>
                ) : (
                    <Tag color="blue">Scheduled Fixture</Tag>
                ))}
            >
                {selectedMatch && (
                    !selectedMatch.started ? (
                        <div>
                            <Card className="fixture-info-card">
                                <Row gutter={[16, 12]} justify="space-between" align="middle" style={{ width: '100%' }}>
                                    <Col xs={24} sm={14}>
                                        <Space direction="vertical" size={4}>
                                            <Title level={4} style={{ margin: 0 }}>Fixture Information</Title>
                                            <div><strong>Category:</strong> {selectedMatch.categoryName ? <Tag color="purple">{selectedMatch.categoryName}</Tag> : <Text type="secondary">Unassigned</Text>}</div>
                                            <div><strong>Match Type:</strong> <Tag color={selectedMatch.type === 'COMPETITIVE' ? 'volcano' : 'blue'}>{selectedMatch.type}</Tag></div>
                                            <div><strong>Date & Time:</strong> {selectedMatch.date} at {selectedMatch.time}</div>
                                            <div><strong>Venue:</strong> {selectedMatch.venue}</div>
                                        </Space>
                                    </Col>
                                    <Col xs={24} sm={10} className="half-duration-box">
                                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                                            <Text type="secondary" style={{ fontSize: '12px' }}>Half Duration:</Text>
                                            <Space>
                                                <InputNumber 
                                                    min={1} 
                                                    max={120} 
                                                    value={selectedMatch.halfDuration} 
                                                    onChange={async (val) => {
                                                        if (val && val > 0) {
                                                            try {
                                                                const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/half-duration?duration=${val}`);
                                                                setSelectedMatch(res.data?.body || res.data);
                                                                fetchMatches();
                                                                message.success(`Half duration updated to ${val} minutes.`);
                                                            } catch (err) {
                                                                message.error("Failed to update half duration.");
                                                            }
                                                        }
                                                    }} 
                                                />
                                                <Text type="secondary">mins</Text>
                                            </Space>
                                        </Space>
                                    </Col>
                                </Row>
                            </Card>

                            <Card size="small" className="live-panel-card">
                                <Title level={4} style={{ marginTop: 0 }}><TeamOutlined /> Squad Selection & Starting XI</Title>
                                <p style={{ color: '#64748b' }}>Allocate players registered to the academy into the starting lineup team sheet before kickoff.</p>

                                <Transfer
                                    className="match-lineup-transfer"
                                    dataSource={players.filter(p => p.status === 'ACTIVE' || !p.status).map(p => ({ key: String(p.id), title: `${p.firstName} ${p.lastName}` }))}
                                    titles={['Available Squad', 'Starting XI']}
                                    targetKeys={lineupTargetKeys}
                                    onChange={(nextTargetKeys: React.Key[]) => {
                                        setLineupTargetKeys(nextTargetKeys.map(String));
                                    }}
                                    render={item => item.title}
                                />
                                <Button type="primary" size="large" block onClick={handleUpdateLineup} style={{ marginTop: '16px' }}>
                                    Save and Commit Starting XI Team Sheet
                                </Button>
                            </Card>
                        </div>
                    ) : (
                        <div>
                        {/* Live / Post-Match Score Display */}
                        {(() => {
                            const isPostMatch = Boolean(selectedMatch.ended && !selectedMatch.isLive);
                            const homeLabel = selectedMatch.isHomeMatch ? 'PFA Academy' : selectedMatch.opponentName;
                            const awayLabel = selectedMatch.isHomeMatch ? selectedMatch.opponentName : 'PFA Academy';
                            const opponentScore = selectedMatch.isHomeMatch ? selectedMatch.awayTeamScore : selectedMatch.homeTeamScore;
                            const activeRoster = players.filter((p) => p.status === 'ACTIVE' || !p.status);
                            const onPitchSquad = Array.isArray(activePitchPlayers) && activePitchPlayers.length > 0
                                ? activePitchPlayers
                                : (Array.isArray(lineupPlayers) ? lineupPlayers : []);
                            const hasConfiguredLineup = onPitchSquad.length > 0;
                            const onPitchIds = new Set(onPitchSquad.map((p: any) => Number(p.id)));
                            const subbedOutSet = new Set(substitutedOutIds.map(Number));
                            const benchPool = hasConfiguredLineup
                                ? activeRoster.filter((p) => !onPitchIds.has(Number(p.id)))
                                : activeRoster;
                            const scorerPool = hasConfiguredLineup && !isPostMatch ? onPitchSquad : activeRoster;
                            const isCardIncident = incidentType === 'YELLOW_CARD' || incidentType === 'RED_CARD';

                            return (
                                <>
                                <div className="live-scoreboard-card">
                                    <div className="scoreboard-top-bar">
                                        <Tag color={isPostMatch ? 'gold' : 'red'} style={{ margin: 0, fontWeight: 700 }}>
                                            {isPostMatch
                                                ? 'CONCLUDED • POST-MATCH EDIT'
                                                : selectedMatch.status === 'HALFTIME'
                                                    ? 'HALFTIME'
                                                    : selectedMatch.status === 'SECOND_HALF'
                                                        ? '2ND HALF LIVE'
                                                        : '1ST HALF LIVE'}
                                        </Tag>
                                        {selectedMatch.categoryName && (
                                            <Tag color="purple" style={{ margin: 0 }}>{selectedMatch.categoryName}</Tag>
                                        )}
                                        <Tag color={selectedMatch.type === 'COMPETITIVE' ? 'volcano' : 'blue'} style={{ margin: 0 }}>
                                            {selectedMatch.type}
                                        </Tag>
                                    </div>

                                    <div className="scoreboard-teams-grid">
                                        <div className="scoreboard-team-col">
                                            <span className="scoreboard-team-name" title={homeLabel}>{homeLabel}</span>
                                            <span className="scoreboard-team-role">HOME</span>
                                            <span className="scoreboard-score-digit">{selectedMatch.homeTeamScore}</span>
                                            <Space size="small">
                                                <Button
                                                    className="scoreboard-step-btn"
                                                    shape="circle"
                                                    icon={<MinusOutlined />}
                                                    aria-label="Decrease home score"
                                                    onClick={() => handleModifyScore(Math.max(0, selectedMatch.homeTeamScore - 1), selectedMatch.awayTeamScore)}
                                                />
                                                <Button
                                                    className="scoreboard-step-btn"
                                                    shape="circle"
                                                    icon={<PlusOutlined />}
                                                    aria-label="Increase home score"
                                                    onClick={() => handleModifyScore(selectedMatch.homeTeamScore + 1, selectedMatch.awayTeamScore)}
                                                />
                                            </Space>
                                        </div>

                                        <span className="scoreboard-colon">:</span>

                                        <div className="scoreboard-team-col">
                                            <span className="scoreboard-team-name" title={awayLabel}>{awayLabel}</span>
                                            <span className="scoreboard-team-role">AWAY</span>
                                            <span className="scoreboard-score-digit">{selectedMatch.awayTeamScore}</span>
                                            <Space size="small">
                                                <Button
                                                    className="scoreboard-step-btn"
                                                    shape="circle"
                                                    icon={<MinusOutlined />}
                                                    aria-label="Decrease away score"
                                                    onClick={() => handleModifyScore(selectedMatch.homeTeamScore, Math.max(0, selectedMatch.awayTeamScore - 1))}
                                                />
                                                <Button
                                                    className="scoreboard-step-btn"
                                                    shape="circle"
                                                    icon={<PlusOutlined />}
                                                    aria-label="Increase away score"
                                                    onClick={() => handleModifyScore(selectedMatch.homeTeamScore, selectedMatch.awayTeamScore + 1)}
                                                />
                                            </Space>
                                        </div>
                                    </div>

                                    {isPostMatch ? (
                                        <div className="scoreboard-meta-footer" style={{ flexDirection: 'column', gap: 10 }}>
                                            <Space wrap size="middle" style={{ justifyContent: 'center' }}>
                                                <Space size={6}>
                                                    <span style={{ color: '#cbd5e1', fontSize: 12 }}>Home FT:</span>
                                                    <InputNumber
                                                        min={0}
                                                        max={99}
                                                        size="small"
                                                        value={editHomeScore}
                                                        onChange={(val) => setEditHomeScore(Number(val ?? 0))}
                                                        style={{ width: 64 }}
                                                    />
                                                </Space>
                                                <Space size={6}>
                                                    <span style={{ color: '#cbd5e1', fontSize: 12 }}>Away FT:</span>
                                                    <InputNumber
                                                        min={0}
                                                        max={99}
                                                        size="small"
                                                        value={editAwayScore}
                                                        onChange={(val) => setEditAwayScore(Number(val ?? 0))}
                                                        style={{ width: 64 }}
                                                    />
                                                </Space>
                                                {selectedMatch.type === 'COMPETITIVE' && (
                                                    <>
                                                        <Space size={6}>
                                                            <span style={{ color: '#cbd5e1', fontSize: 12 }}>Home PEN:</span>
                                                            <InputNumber
                                                                min={0}
                                                                max={99}
                                                                size="small"
                                                                value={editHomePenScore}
                                                                onChange={(val) => setEditHomePenScore(Number(val ?? 0))}
                                                                style={{ width: 64 }}
                                                            />
                                                        </Space>
                                                        <Space size={6}>
                                                            <span style={{ color: '#cbd5e1', fontSize: 12 }}>Away PEN:</span>
                                                            <InputNumber
                                                                min={0}
                                                                max={99}
                                                                size="small"
                                                                value={editAwayPenScore}
                                                                onChange={(val) => setEditAwayPenScore(Number(val ?? 0))}
                                                                style={{ width: 64 }}
                                                            />
                                                        </Space>
                                                    </>
                                                )}
                                                <Button
                                                    type="primary"
                                                    size="small"
                                                    onClick={handleSaveDirectScore}
                                                    loading={savingDirectScore}
                                                >
                                                    Save Score
                                                </Button>
                                            </Space>
                                            <Space size={8} style={{ color: '#cbd5e1', fontSize: 12 }}>
                                                <span>Half Duration (mins):</span>
                                                <InputNumber
                                                    min={1}
                                                    max={120}
                                                    size="small"
                                                    value={selectedMatch.halfDuration}
                                                    style={{ width: 70 }}
                                                    onChange={async (val) => {
                                                        if (val && val > 0) {
                                                            try {
                                                                const res = await apiClient.put<any>(`/matches/${selectedMatch.id}/half-duration?duration=${val}`);
                                                                setSelectedMatch(res.data?.body || res.data);
                                                                fetchMatches();
                                                                message.success(`Half duration updated to ${val} minutes.`);
                                                            } catch {
                                                                message.error('Failed to update half duration.');
                                                            }
                                                        }
                                                    }}
                                                />
                                                <span style={{ color: '#94a3b8' }}>• Used for player minutes & rankings</span>
                                            </Space>
                                        </div>
                                    ) : (
                                        <div className="scoreboard-meta-footer">
                                            <span className="scoreboard-live-clock">
                                                <Badge status="processing" color="red" /> Live Time: {tickerTime}'
                                            </span>
                                        </div>
                                    )}

                                    {isMobile && (
                                        <div className="scoreboard-phase-actions">
                                            {selectedMatch.status === 'FIRST_HALF' && (
                                                <Button type="primary" danger icon={<PauseCircleOutlined />} size="large" onClick={handleHalftime}>
                                                    End 1st Half (Halftime)
                                                </Button>
                                            )}
                                            {selectedMatch.status === 'HALFTIME' && (
                                                <Button type="primary" icon={<PlayCircleOutlined />} size="large" onClick={handleStartSecondHalf}>
                                                    Start 2nd Half
                                                </Button>
                                            )}
                                            {selectedMatch.status === 'SECOND_HALF' && (
                                                <Button type="primary" danger icon={<CheckCircleOutlined />} size="large" onClick={() => handleEndMatch(selectedMatch.id)}>
                                                    Finalize Full-Time
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <Tabs
                                    activeKey={liveControlTab}
                                    onChange={setLiveControlTab}
                                    items={[
                                        {
                                            key: 'updates',
                                            label: isPostMatch ? 'Match Events & Details' : 'Live Updates & Feed',
                                            children: (
                                                <>
                                                    <Row gutter={[16, 16]}>
                                                        <Col xs={24} md={12}>
                                                            <Card
                                                                size="small"
                                                                className="live-panel-card"
                                                                title={<span><TrophyOutlined style={{ color: goalMode === 'CONCEDED' ? '#cf1322' : '#fa8c16' }} /> Goal Logger</span>}
                                                            >
                                                                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                                                                    <Segmented
                                                                        block
                                                                        value={goalMode}
                                                                        onChange={(val) => setGoalMode(val as 'SCORED' | 'CONCEDED')}
                                                                        options={[
                                                                            { label: '⚽ Goal Scored (PFA)', value: 'SCORED' },
                                                                            { label: '🥅 Goal Conceded', value: 'CONCEDED' },
                                                                        ]}
                                                                    />

                                                                    {goalMode === 'SCORED' ? (
                                                                        <>
                                                                            <div>
                                                                                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: 4 }}>
                                                                                    Scorer Player{hasConfiguredLineup ? ' (On Pitch)' : ' (Full Squad)'}:
                                                                                </Text>
                                                                                <Select
                                                                                    placeholder="Choose scorer"
                                                                                    style={{ width: '100%' }}
                                                                                    size="middle"
                                                                                    value={goalScorerId || undefined}
                                                                                    onChange={(val) => {
                                                                                        setGoalScorerId(val);
                                                                                        if (val && goalAssistId && Number(val) === Number(goalAssistId)) {
                                                                                            setGoalAssistId(null);
                                                                                        }
                                                                                    }}
                                                                                    showSearch
                                                                                    optionFilterProp="children"
                                                                                >
                                                                                    {scorerPool.map((p: any) => (
                                                                                        <Option key={p.id} value={p.id}>
                                                                                            {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName}{p.isSubstitute ? ' (Sub)' : ''}
                                                                                        </Option>
                                                                                    ))}
                                                                                </Select>
                                                                            </div>

                                                                            <div>
                                                                                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: 4 }}>
                                                                                    Assisted By (Optional):
                                                                                </Text>
                                                                                <Select
                                                                                    placeholder="Select assist provider (unassisted if empty)"
                                                                                    style={{ width: '100%' }}
                                                                                    size="middle"
                                                                                    value={goalAssistId || undefined}
                                                                                    onChange={(val) => setGoalAssistId(val ?? null)}
                                                                                    disabled={goalType === 'OWN_GOAL'}
                                                                                    allowClear
                                                                                    showSearch
                                                                                    optionFilterProp="children"
                                                                                >
                                                                                    {scorerPool
                                                                                        .filter((p: any) => !goalScorerId || Number(p.id) !== Number(goalScorerId))
                                                                                        .map((p: any) => (
                                                                                            <Option key={p.id} value={p.id}>
                                                                                                {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName}{p.isSubstitute ? ' (Sub)' : ''}
                                                                                            </Option>
                                                                                        ))}
                                                                                </Select>
                                                                            </div>

                                                                            <div className="inline-field-row">
                                                                                <Text style={{ fontSize: 13 }}>Goal Type:</Text>
                                                                                <Select
                                                                                    value={goalType}
                                                                                    onChange={(val) => {
                                                                                        setGoalType(val);
                                                                                        if (val === 'OWN_GOAL') setGoalAssistId(null);
                                                                                    }}
                                                                                    style={{ width: 145 }}
                                                                                >
                                                                                    <Option value="REGULAR">Open Play</Option>
                                                                                    <Option value="PENALTY">Penalty</Option>
                                                                                    <Option value="FREEKICK">Freekick</Option>
                                                                                    <Option value="OWN_GOAL">Own Goal</Option>
                                                                                </Select>
                                                                            </div>

                                                                            <div className="inline-field-row">
                                                                                <Text style={{ fontSize: 13 }}>Minute:</Text>
                                                                                <Input value={eventTime} onChange={(e) => setEventTime(e.target.value)} style={{ width: 100 }} />
                                                                            </div>

                                                                            {isPostMatch && (
                                                                                <Checkbox
                                                                                    checked={goalUpdateScore}
                                                                                    onChange={(e) => setGoalUpdateScore(e.target.checked)}
                                                                                    style={{ fontSize: 12 }}
                                                                                >
                                                                                    Also update scoreboard (+1)
                                                                                </Checkbox>
                                                                            )}

                                                                            <Button type="primary" size="large" block onClick={handleLogDetailedGoal} loading={submittingGoal}>
                                                                                Commit Goal Scored
                                                                            </Button>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <div className="goal-conceded-callout">
                                                                                <strong>Opponent Goal:</strong> Logs a <strong>Goal Conceded</strong> against PFA Academy and adds +1 to <strong>{selectedMatch.opponentName}</strong>&apos;s score.
                                                                            </div>

                                                                            <div className="inline-field-row">
                                                                                <Text style={{ fontSize: 13 }}>Minute Conceded:</Text>
                                                                                <Input value={eventTime} onChange={(e) => setEventTime(e.target.value)} style={{ width: 100 }} />
                                                                            </div>

                                                                            <Button
                                                                                type="primary"
                                                                                danger
                                                                                size="large"
                                                                                block
                                                                                onClick={handleLogGoalConceded}
                                                                                loading={submittingGoal}
                                                                            >
                                                                                Log Goal Conceded (+1 {selectedMatch.opponentName})
                                                                            </Button>

                                                                            {opponentScore > 0 && (
                                                                                <Button
                                                                                    type="default"
                                                                                    danger
                                                                                    block
                                                                                    onClick={handleDisallowOpponentGoal}
                                                                                    loading={submittingGoal}
                                                                                >
                                                                                    Disallow Opponent Goal (-1)
                                                                                </Button>
                                                                            )}
                                                                        </>
                                                                    )}
                                                                </Space>
                                                            </Card>
                                                        </Col>

                                                        <Col xs={24} md={12}>
                                                            <Card size="small" className="live-panel-card" title={<span><SwapOutlined style={{ color: '#1890ff' }} /> Log Player Substitution</span>}>
                                                                <Space direction="vertical" size={10} style={{ width: '100%' }}>
                                                                    <div>
                                                                        <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: 4 }}>Outgoing Player (Off — Currently On Pitch):</Text>
                                                                        <Select 
                                                                            placeholder="Select player leaving" 
                                                                            style={{ width: '100%' }}
                                                                            value={subPlayerOutId || undefined}
                                                                            onChange={setSubPlayerOutId}
                                                                            showSearch
                                                                            optionFilterProp="children"
                                                                        >
                                                                            {hasConfiguredLineup ? (
                                                                                onPitchSquad.map((p: any) => (
                                                                                    <Option key={p.id} value={p.id}>
                                                                                        {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName} ({p.isSubstitute ? 'Sub In' : 'Starter'})
                                                                                    </Option>
                                                                                ))
                                                                            ) : (
                                                                                activeRoster.map(p => (
                                                                                    <Option key={p.id} value={p.id}>{p.firstName} {p.lastName}</Option>
                                                                                ))
                                                                            )}
                                                                        </Select>
                                                                    </div>
                                                                    <div>
                                                                        <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: 4 }}>Incoming Player (On — Bench / Available):</Text>
                                                                        <Select 
                                                                            placeholder="Select player entering" 
                                                                            style={{ width: '100%' }}
                                                                            value={subPlayerInId || undefined}
                                                                            onChange={setSubPlayerInId}
                                                                            showSearch
                                                                            optionFilterProp="children"
                                                                        >
                                                                            {benchPool.map(p => (
                                                                                <Option key={p.id} value={p.id}>
                                                                                    {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName}{subbedOutSet.has(Number(p.id)) ? ' (Subbed Off)' : ''}
                                                                                </Option>
                                                                            ))}
                                                                        </Select>
                                                                    </div>
                                                                    <div className="inline-field-row">
                                                                        <Text style={{ fontSize: 13 }}>Minute:</Text>
                                                                        <Input value={eventTime} onChange={(e) => setEventTime(e.target.value)} style={{ width: 100 }} />
                                                                    </div>
                                                                    <Button type="primary" size="large" block onClick={handleLogSubstitution} loading={submittingSub}>
                                                                        Commit Sub
                                                                    </Button>
                                                                </Space>
                                                            </Card>
                                                        </Col>
                                                    </Row>

                                                    <Card size="small" className="live-panel-card" title={<span><Badge status={isPostMatch ? 'default' : 'processing'} /> {isPostMatch ? 'Post-Match Incident & Card Logger' : 'Live Match Incident & Card Logger'}</span>}>
                                                        <Row gutter={[12, 12]} align="bottom">
                                                            <Col xs={24} sm={12} md={6}>
                                                                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: '4px' }}>Incident Type:</Text>
                                                                <Select value={incidentType} onChange={setIncidentType} style={{ width: '100%' }}>
                                                                    <Option value="YELLOW_CARD">Yellow Card</Option>
                                                                    <Option value="RED_CARD">Red Card</Option>
                                                                    <Option value="CORNER">Corner Kick</Option>
                                                                    <Option value="FREEKICK">Freekick</Option>
                                                                    <Option value="SHOT_ON_TARGET">Shot (On Target)</Option>
                                                                    <Option value="SAVE">Save</Option>
                                                                    <Option value="MISSED_CHANCE">Missed Chance</Option>
                                                                    <Option value="MISSED_PENALTY">Missed Penalty</Option>
                                                                </Select>
                                                            </Col>
                                                            <Col xs={24} sm={12} md={6}>
                                                                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: '4px' }}>Team:</Text>
                                                                <Select
                                                                    value={incidentTeam}
                                                                    onChange={(val) => {
                                                                        setIncidentTeam(val);
                                                                        if (val === 'AWAY') setIncidentPlayerId(null);
                                                                    }}
                                                                    style={{ width: '100%' }}
                                                                >
                                                                    <Option value="HOME">PFA Academy</Option>
                                                                    <Option value="AWAY">{selectedMatch.opponentName}</Option>
                                                                </Select>
                                                            </Col>
                                                            <Col xs={24} sm={12} md={6}>
                                                                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: '4px' }}>
                                                                    {incidentType === 'CORNER' || incidentType === 'FREEKICK'
                                                                        ? 'Taker (PFA only):'
                                                                        : incidentType === 'SAVE'
                                                                            ? 'Goalkeeper / Player (PFA only):'
                                                                            : 'Player (PFA only):'}
                                                                </Text>
                                                                <Select 
                                                                    placeholder={
                                                                        incidentType === 'CORNER' || incidentType === 'FREEKICK'
                                                                            ? 'Select taker'
                                                                            : incidentType === 'SAVE'
                                                                                ? 'Select goalkeeper / player'
                                                                                : 'Select player'
                                                                    }
                                                                    style={{ width: '100%' }}
                                                                    value={incidentPlayerId || undefined}
                                                                    onChange={setIncidentPlayerId}
                                                                    disabled={incidentTeam === 'AWAY'}
                                                                    allowClear
                                                                    showSearch
                                                                    optionFilterProp="children"
                                                                >
                                                                    {hasConfiguredLineup && (isCardIncident || isPostMatch) ? (
                                                                        <>
                                                                            <OptGroup label="On Pitch">
                                                                                {onPitchSquad.map((p: any) => (
                                                                                    <Option key={p.id} value={p.id}>
                                                                                        {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName}{p.isSubstitute ? ' (Sub)' : ''}
                                                                                    </Option>
                                                                                ))}
                                                                            </OptGroup>
                                                                            {benchPool.length > 0 && (
                                                                                <OptGroup label="Bench / Squad">
                                                                                    {benchPool.map((p) => (
                                                                                        <Option key={p.id} value={p.id}>
                                                                                            {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName}
                                                                                        </Option>
                                                                                    ))}
                                                                                </OptGroup>
                                                                            )}
                                                                        </>
                                                                    ) : (
                                                                        (hasConfiguredLineup ? onPitchSquad : activeRoster).map((p: any) => (
                                                                            <Option key={p.id} value={p.id}>
                                                                                {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.firstName} {p.lastName}{p.isSubstitute ? ' (Sub)' : ''}
                                                                            </Option>
                                                                        ))
                                                                    )}
                                                                </Select>
                                                            </Col>
                                                            <Col xs={12} sm={6} md={3}>
                                                                <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginBottom: '4px' }}>Minute:</Text>
                                                                <Input value={eventTime} onChange={(e) => setEventTime(e.target.value)} style={{ width: '100%' }} />
                                                            </Col>
                                                            <Col xs={12} sm={6} md={3}>
                                                                <Button type="primary" block onClick={handleLogIncident} loading={submittingIncident}>
                                                                    Log
                                                                </Button>
                                                            </Col>
                                                        </Row>
                                                    </Card>

                                                    <Card size="small" className="live-panel-card" title={<span><HistoryOutlined /> {isPostMatch ? 'Match Timeline' : 'Live Match Timeline'} ({timelineEvents.length})</span>}>
                                                        {loadingTimeline ? (
                                                            <div style={{ textAlign: 'center', padding: '12px' }}>Syncing events...</div>
                                                        ) : (!Array.isArray(timelineEvents) || timelineEvents.length === 0) ? (
                                                            <Text type="secondary" style={{ fontStyle: 'italic', display: 'block', textAlign: 'center', padding: '12px' }}>No events recorded for this match yet.</Text>
                                                        ) : (
                                                            <div className="live-timeline-scroll">
                                                                {Array.isArray(timelineEvents) && timelineEvents.map((evt, idx) => {
                                                                    const meta = getTimelineEventMeta(evt);
                                                                    const rowKey = evt.eventSource && evt.eventId ? `${evt.eventSource}-${evt.eventId}` : String(idx);
                                                                    const canDelete = isPostMatch && Boolean(evt.eventSource && evt.eventId);
                                                                    return (
                                                                        <div key={rowKey} className="live-timeline-row">
                                                                            <Tag color={meta.color} style={{ minWidth: '46px', textAlign: 'center', margin: 0 }}>
                                                                                {evt.matchTime}'
                                                                            </Tag>
                                                                            <span>{meta.icon}</span>
                                                                            <Text style={{ flex: 1 }}>{evt.description}</Text>
                                                                            {canDelete && (
                                                                                <Popconfirm
                                                                                    title="Remove this event?"
                                                                                    description={
                                                                                        evt.eventSource === 'GOAL'
                                                                                            ? 'This goal entry will be removed. The scoreboard will stay unchanged so you can adjust it above if needed.'
                                                                                            : 'This timeline entry will be deleted.'
                                                                                    }
                                                                                    okText="Remove"
                                                                                    okType="danger"
                                                                                    onConfirm={() => handleDeleteTimelineEvent(evt)}
                                                                                >
                                                                                    <Button
                                                                                        type="text"
                                                                                        size="small"
                                                                                        danger
                                                                                        icon={<DeleteOutlined />}
                                                                                        loading={deletingEventKey === rowKey}
                                                                                        aria-label="Remove timeline event"
                                                                                    />
                                                                                </Popconfirm>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </Card>
                                                </>
                                            ),
                                        },
                                        {
                                            key: 'lineup',
                                            label: <span><TeamOutlined /> Starting XI ({lineupTargetKeys.length})</span>,
                                            children: (
                                                <Card size="small" className="live-panel-card">
                                                    <Title level={5} style={{ marginTop: 0 }}><TeamOutlined /> Squad Selection & Starting XI</Title>
                                                    <p style={{ color: '#64748b', fontSize: 13 }}>Allocate players registered to the academy into the starting lineup.</p>

                                                    <Transfer
                                                        className="match-lineup-transfer"
                                                        dataSource={players.filter(p => p.status === 'ACTIVE' || !p.status).map(p => ({ key: String(p.id), title: `${p.firstName} ${p.lastName}` }))}
                                                        titles={['Available Squad', 'Starting XI']}
                                                        targetKeys={lineupTargetKeys}
                                                        onChange={(nextTargetKeys: React.Key[]) => {
                                                            setLineupTargetKeys(nextTargetKeys.map(String));
                                                        }}
                                                        render={item => item.title}
                                                    />
                                                    <Button type="primary" size="large" block onClick={handleUpdateLineup} style={{ marginTop: '14px' }}>
                                                        Save and Commit Starting XI Team Sheet
                                                    </Button>
                                                </Card>
                                            ),
                                        },
                                    ]}
                                />
                                </>
                            );
                        })()}
                        </div>
                    )
                )}
            </Drawer>

            {/* MODAL: MEDIA CENTER */}
            <Modal
                title={`Match Media Center — PFA vs ${selectedMatchForMedia?.opponentName}`}
                open={isMediaModalOpen}
                onCancel={() => {
                    setIsMediaModalOpen(false);
                    setSelectedMatchForMedia(null);
                }}
                footer={[
                    <Button key="close" onClick={() => {
                        setIsMediaModalOpen(false);
                        setSelectedMatchForMedia(null);
                    }}>
                        Close Media Hub
                    </Button>
                ]}
                width={isMobile ? '95%' : 700}
                destroyOnClose
            >
                {selectedMatchForMedia && (
                    <div style={{ marginTop: '16px' }}>
                        <Title level={4}>Upload Match Media Assets</Title>
                        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
                            <Col xs={24} sm={12}>
                                <div style={{ border: '1px dashed #d9d9d9', padding: '16px', borderRadius: '8px', textAlign: 'center', background: '#fafafa' }}>
                                    <Text strong style={{ display: 'block', marginBottom: '8px' }}>Add Match Photo</Text>
                                    <Upload
                                        beforeUpload={(file) => {
                                            handleUploadMedia(file, 'photo');
                                            return false;
                                        }}
                                        showUploadList={false}
                                    >
                                        <Button icon={<UploadOutlined />} loading={uploadingMedia}>Upload Image</Button>
                                    </Upload>
                                </div>
                            </Col>
                            <Col xs={24} sm={12}>
                                <div style={{ border: '1px dashed #d9d9d9', padding: '16px', borderRadius: '8px', textAlign: 'center', background: '#fafafa' }}>
                                    <Text strong style={{ display: 'block', marginBottom: '8px' }}>Add Match Video</Text>
                                    <Upload
                                        beforeUpload={(file) => {
                                            handleUploadMedia(file, 'video');
                                            return false;
                                        }}
                                        showUploadList={false}
                                    >
                                        <Button icon={<UploadOutlined />} loading={uploadingMedia}>Upload Clip</Button>
                                    </Upload>
                                </div>
                            </Col>
                        </Row>

                        <Divider />

                        <Title level={4}>Photos ({selectedMatchForMedia.photoUrls?.length || 0})</Title>
                        {(!selectedMatchForMedia.photoUrls || selectedMatchForMedia.photoUrls.length === 0) ? (
                            <Text type="secondary" style={{ fontStyle: 'italic', display: 'block', marginBottom: '16px' }}>No match photographs uploaded yet.</Text>
                        ) : (
                            <Row gutter={[16, 16]} style={{ marginBottom: '24px', maxHeight: '200px', overflowY: 'auto' }}>
                                {selectedMatchForMedia.photoUrls.map((url, idx) => (
                                    <Col span={6} key={idx}>
                                        <a href={url} target="_blank" rel="noopener noreferrer">
                                            <img src={url} alt={`Match clip ${idx}`} style={{ width: '100%', height: '80px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #f0f0f0' }} />
                                        </a>
                                    </Col>
                                ))}
                            </Row>
                        )}

                        <Title level={4}>Videos ({selectedMatchForMedia.videoUrls?.length || 0})</Title>
                        {(!selectedMatchForMedia.videoUrls || selectedMatchForMedia.videoUrls.length === 0) ? (
                            <Text type="secondary" style={{ fontStyle: 'italic' }}>No video highlights or clips uploaded yet.</Text>
                        ) : (
                            <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                {selectedMatchForMedia.videoUrls.map((url, idx) => (
                                    <div key={idx} style={{ display: 'flex', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f0f0f0' }}>
                                        <VideoCameraOutlined style={{ marginRight: '8px', color: '#1890ff' }} />
                                        <a href={url} target="_blank" rel="noopener noreferrer" style={{ wordBreak: 'break-all' }}>
                                            Highlight Clip #{idx + 1}
                                        </a>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </Modal>

            {/* MODAL: ENTER RESULT FOR UNTRACKED / OFFLINE MATCH */}
            <Modal
                title={`Enter Match Result: PFA vs ${offlineResultMatch?.opponentName || ''}`}
                open={isOfflineResultModalOpen}
                onCancel={() => {
                    setIsOfflineResultModalOpen(false);
                    setOfflineResultMatch(null);
                }}
                footer={[
                    <Button
                        key="cancel"
                        onClick={() => {
                            setIsOfflineResultModalOpen(false);
                            setOfflineResultMatch(null);
                        }}
                    >
                        Cancel
                    </Button>,
                    <Button
                        key="save-only"
                        loading={submittingOfflineResult}
                        onClick={() => handleFinalizeOfflineResult(false)}
                    >
                        Save Score Only
                    </Button>,
                    <Button
                        key="save-and-edit"
                        type="primary"
                        loading={submittingOfflineResult}
                        onClick={() => handleFinalizeOfflineResult(true)}
                    >
                        Save &amp; Add Lineup / Events
                    </Button>,
                ]}
                width={isMobile ? '95%' : 520}
                destroyOnClose
            >
                {offlineResultMatch && (
                    <Space direction="vertical" style={{ width: '100%', marginTop: 8 }} size="middle">
                        <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <Text strong>
                                {offlineResultMatch.isHomeMatch ? 'PFA Academy' : offlineResultMatch.opponentName}{' '}
                                <span style={{ color: '#ff4d4f' }}>vs</span>{' '}
                                {offlineResultMatch.isHomeMatch ? offlineResultMatch.opponentName : 'PFA Academy'}
                            </Text>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                                {offlineResultMatch.date} @ {offlineResultMatch.time} • {offlineResultMatch.venue}
                            </div>
                        </div>

                        <Text type="secondary" style={{ fontSize: 13 }}>
                            Record the final score for a match that was not updated live. It will be marked as concluded so you can add the Starting XI, goals, assists, substitutions, cards, saves, and other events right afterwards.
                        </Text>

                        <Row gutter={16}>
                            <Col span={12}>
                                <Text strong style={{ display: 'block', marginBottom: 6 }}>
                                    {offlineResultMatch.isHomeMatch ? 'PFA Academy (Home)' : `${offlineResultMatch.opponentName} (Home)`}
                                </Text>
                                <InputNumber
                                    min={0}
                                    max={99}
                                    size="large"
                                    style={{ width: '100%' }}
                                    value={offlineHomeScore}
                                    onChange={(val) => setOfflineHomeScore(Number(val ?? 0))}
                                />
                            </Col>
                            <Col span={12}>
                                <Text strong style={{ display: 'block', marginBottom: 6 }}>
                                    {offlineResultMatch.isHomeMatch ? `${offlineResultMatch.opponentName} (Away)` : 'PFA Academy (Away)'}
                                </Text>
                                <InputNumber
                                    min={0}
                                    max={99}
                                    size="large"
                                    style={{ width: '100%' }}
                                    value={offlineAwayScore}
                                    onChange={(val) => setOfflineAwayScore(Number(val ?? 0))}
                                />
                            </Col>
                        </Row>

                        <div>
                            <Text strong style={{ display: 'block', marginBottom: 6 }}>
                                Half Duration (minutes)
                            </Text>
                            <InputNumber
                                min={1}
                                max={120}
                                size="large"
                                style={{ width: '100%' }}
                                value={offlineHalfDuration}
                                onChange={(val) => setOfflineHalfDuration(Number(val ?? 45))}
                            />
                        </div>
                    </Space>
                )}
            </Modal>

            {/* MODAL: COMPLETED MATCH DETAILS & GALLERY */}
            <Modal
                title={`Match Summary & Analytics: PFA vs ${selectedMatchForDetails?.opponentName}`}
                open={isDetailsModalOpen}
                onCancel={() => {
                    setIsDetailsModalOpen(false);
                    setSelectedMatchForDetails(null);
                }}
                footer={[
                    selectedMatchForDetails && selectedMatchForDetails.status !== 'CANCELLED' && (
                        <Button
                            key="edit"
                            icon={<EditOutlined />}
                            onClick={() => {
                                const matchToEdit = selectedMatchForDetails;
                                setIsDetailsModalOpen(false);
                                setSelectedMatchForDetails(null);
                                openLiveControlRoom(matchToEdit);
                            }}
                        >
                            Edit Match Details
                        </Button>
                    ),
                    <Button key="close" type="primary" onClick={() => {
                        setIsDetailsModalOpen(false);
                        setSelectedMatchForDetails(null);
                    }}>
                        Close Details
                    </Button>
                ]}
                width={isMobile ? '95%' : 800}
                destroyOnClose
            >
                {selectedMatchForDetails && (
                    <Spin spinning={loadingDetails}>
                        <div style={{ marginTop: '16px' }}>
                            {/* Scoreboard banner */}
                            <div style={{ textAlign: 'center', background: '#001529', color: '#fff', padding: '20px', borderRadius: '8px', marginBottom: '24px' }}>
                                <Title level={4} style={{ color: '#fff', margin: 0 }}>MATCH CONCLUDED</Title>
                                <div style={{ fontSize: '30px', fontWeight: 'bold', margin: '8px 0', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px' }}>
                                    <span>{selectedMatchForDetails.isHomeMatch ? 'PFA Academy' : selectedMatchForDetails.opponentName}</span>
                                    <span style={{ background: '#ff4d4f', padding: '4px 12px', borderRadius: '6px' }}>
                                        {selectedMatchForDetails.homeTeamScore} - {selectedMatchForDetails.awayTeamScore}
                                    </span>
                                    <span>{selectedMatchForDetails.isHomeMatch ? selectedMatchForDetails.opponentName : 'PFA Academy'}</span>
                                </div>
                                <Space size="middle" wrap style={{ fontSize: '13px', color: '#a0a0a0' }}>
                                    {selectedMatchForDetails.categoryName && (
                                        <Tag color="purple" style={{ margin: 0 }}>{selectedMatchForDetails.categoryName}</Tag>
                                    )}
                                    <span><CalendarOutlined /> {selectedMatchForDetails.date} @ {selectedMatchForDetails.time}</span>
                                    <span><EnvironmentOutlined /> {selectedMatchForDetails.venue}</span>
                                    <span><TrophyOutlined /> {selectedMatchForDetails.type} Match</span>
                                </Space>
                            </div>

                            <Row gutter={[24, 24]}>
                                {/* Starting XI */}
                                <Col xs={24} md={12}>
                                    <Card title={<span><TeamOutlined style={{ color: '#1890ff' }} /> Starting Lineup XI</span>} bordered className="match-detail-card" style={{ height: '100%' }}>
                                        {detailLineup.length === 0 ? (
                                            <Text type="secondary" style={{ fontStyle: 'italic' }}>No lineup submitted for this match.</Text>
                                        ) : (
                                            <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                                                {detailLineup.map((player) => (
                                                    <div key={player.id} style={{ padding: '8px 12px', borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <Text strong>#{player.jerseyNumber || '-'} {player.firstName} {player.lastName}</Text>
                                                        <Tag color="blue">Starter</Tag>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </Card>
                                </Col>

                                {/* Match Timeline */}
                                <Col xs={24} md={12}>
                                    <Card title={<span><HistoryOutlined style={{ color: '#fa8c16' }} /> Match Timeline Events</span>} bordered className="match-detail-card" style={{ height: '100%' }}>
                                        {detailTimeline.length === 0 ? (
                                            <Text type="secondary" style={{ fontStyle: 'italic' }}>No timeline events recorded.</Text>
                                        ) : (
                                            <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                {detailTimeline.map((evt: any, index: number) => {
                                                    const meta = getTimelineEventMeta(evt);
                                                    return (
                                                        <div key={index} style={{ padding: '8px', borderRadius: '4px', background: '#fafafa', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                                                            <span style={{ fontWeight: 'bold', minWidth: '40px', color: '#1890ff' }}>{evt.matchTime}'</span>
                                                            <span style={{ fontSize: '16px' }}>{meta.icon}</span>
                                                            <Text style={{ fontSize: '13px' }}>{evt.description}</Text>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </Card>
                                </Col>
                            </Row>

                            <Divider style={{ margin: '24px 0' }} />

                            {/* Media Assets Section */}
                            <Title level={4}><VideoCameraOutlined style={{ color: '#eb2f96' }} /> Media & Gallery Assets</Title>
                            
                            <Row gutter={[16, 16]} style={{ marginTop: '12px' }}>
                                <Col xs={24} md={12}>
                                    <Card type="inner" title={`Photos (${selectedMatchForDetails.photoUrls?.length || 0})`}>
                                        {(!selectedMatchForDetails.photoUrls || selectedMatchForDetails.photoUrls.length === 0) ? (
                                            <Text type="secondary" style={{ fontStyle: 'italic' }}>No match photographs uploaded.</Text>
                                        ) : (
                                            <Row gutter={[8, 8]} style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                                {selectedMatchForDetails.photoUrls.map((url, idx) => (
                                                    <Col span={8} key={idx}>
                                                        <a href={url} target="_blank" rel="noopener noreferrer">
                                                            <img src={url} alt={`Match Photo ${idx}`} style={{ width: '100%', height: '60px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #f0f0f0' }} />
                                                        </a>
                                                    </Col>
                                                ))}
                                            </Row>
                                        )}
                                    </Card>
                                </Col>

                                <Col xs={24} md={12}>
                                    <Card type="inner" title={`Videos (${selectedMatchForDetails.videoUrls?.length || 0})`}>
                                        {(!selectedMatchForDetails.videoUrls || selectedMatchForDetails.videoUrls.length === 0) ? (
                                            <Text type="secondary" style={{ fontStyle: 'italic' }}>No match video clips uploaded.</Text>
                                        ) : (
                                            <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                {selectedMatchForDetails.videoUrls.map((url, idx) => (
                                                    <div key={idx} style={{ padding: '6px 12px', background: '#fafafa', borderRadius: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <Text ellipsis style={{ maxWidth: '60%', fontSize: '12px' }}>Clip #{idx + 1}</Text>
                                                        <Button size="small" type="link" href={url} target="_blank" rel="noopener noreferrer" icon={<VideoCameraOutlined />}>
                                                            Watch
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </Card>
                                </Col>
                            </Row>
                        </div>
                    </Spin>
                )}
            </Modal>
        </div>
    );
};