import { apiClient } from '../../config/axios';

export interface WdlSplit {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  winRate: number;
  ppg: number;
}

export interface MatchOutcomeRecord {
  id: number;
  date: string;
  opponentName: string;
  categoryId: number | null;
  categoryName: string | null;
  centreId: number | null;
  centreName: string | null;
  matchType: string;
  isHome: boolean;
  pfaScore: number;
  oppScore: number;
  result: 'W' | 'D' | 'L';
  isPenaltyShootout: boolean;
  pfaPenalties: number;
  oppPenalties: number;
  halfDuration: number;
}

export interface AssessmentPillarSummary {
  techniqueAvg: number;
  insightAvg: number;
  speedAvg: number;
  overallAvg: number;
  subMetrics: {
    ballControl: number;
    passing: number;
    scanning: number;
    decision: number;
    positionalPlay: number;
    sprint: number;
    agility: number;
  };
}

export interface TeamPerformanceOverview {
  meta: {
    scopeLabel: string;
    startDate: string | null;
    endDate: string | null;
    termId: number | null;
    previousTermName: string | null;
    sessionId: number | null;
    centreId: number | null;
    categoryId: number | null;
    matchType: string;
    filters: {
      terms: Array<{
        id: number;
        name: string;
        sessionName: string | null;
        isCurrentActive: boolean;
        startDate: string;
        endDate: string;
      }>;
      sessions: Array<{
        id: number;
        name: string;
        isCurrentActive: boolean;
      }>;
      categories: Array<{ id: number; name: string }>;
      centres: Array<{ id: number; code: string; name: string }>;
    };
  };
  matchResults: WdlSplit & {
    points: number;
    goalDifference: number;
    avgGoalsFor: number;
    avgGoalsAgainst: number;
    cleanSheets: number;
    cleanSheetRate: number;
    failedToScore: number;
    failedToScoreRate: number;
    currentStreak: { type: 'W' | 'D' | 'L' | null; count: number };
    unbeatenStreak: number;
    longestWinStreak: number;
    penaltyShootouts: { total: number; won: number; lost: number };
    recentForm: MatchOutcomeRecord[];
    splits: {
      competitive: WdlSplit;
      friendly: WdlSplit;
      home: WdlSplit;
      away: WdlSplit;
    };
    opponentsH2H: Array<WdlSplit & { opponentName: string; goalDiff: number; lastPlayed: string }>;
    byCategory: Array<WdlSplit & { categoryId: number | null; categoryName: string }>;
  };
  tactical: {
    finishing: {
      shotsOnTargetFor: number;
      shotsOnTargetAgainst: number;
      missedChancesFor: number;
      missedChancesAgainst: number;
      shotConversionRate: number;
      penaltiesScored: number;
      penaltiesMissed: number;
      penaltyConversionRate: number;
    };
    setPieces: {
      cornersFor: number;
      cornersAgainst: number;
      freekicksFor: number;
      freekicksAgainst: number;
      dangerousFreekicksFor: number;
      dangerousFreekicksAgainst: number;
      openPlayGoals: number;
      freekickGoals: number;
      penaltyGoals: number;
      ownGoalsConceded: number;
      setPieceGoalShare: number;
    };
    goalkeeping: {
      savesFor: number;
      savesAgainst: number;
      savesPerMatch: number;
      savePercentage: number;
      shotsOnTargetFacedPerMatch: number;
    };
    scoringTiming: {
      firstHalfGoalsFor: number;
      secondHalfGoalsFor: number;
      firstHalfGoalsAgainst: number;
      secondHalfGoalsAgainst: number;
    };
    teamPlay: {
      assistedGoals: number;
      unassistedGoals: number;
      assistShare: number;
      uniqueGoalscorers: number;
      topGoalDependencyRate: number;
    };
    discipline: {
      yellowCardsFor: number;
      redCardsFor: number;
      yellowCardsAgainst: number;
      redCardsAgainst: number;
      cardsPerMatchFor: number;
      cardsPerMatchAgainst: number;
    };
  };
  squadRotation: {
    activeRosterCount: number;
    playersWithCapsCount: number;
    utilizationRate: number;
    zeroCapPlayersCount: number;
    avgMinutesPerActivePlayer: number;
    top5AvgMinutes: number;
    bottom5AvgMinutes: number;
    minutesEquityRatio: number;
    benchImpact: {
      totalSubstitutions: number;
      avgFirstSubMinute: number | null;
      substituteGoals: number;
      substituteAssists: number;
    };
    zeroCapPlayers: Array<{
      id: number;
      playerId: string;
      fullName: string;
      categoryName: string;
      centreName: string | null;
      position: string | null;
      caps: number;
      minutes: number;
    }>;
  };
  training: {
    totalSessions: number;
    concludedSessions: number;
    scheduledSessions: number;
    playerAttendance: {
      totalRecords: number;
      present: number;
      absent: number;
      excused: number;
      injured: number;
      attendanceRate: number;
      injuryRate: number;
    };
    coachAttendance: {
      totalRecords: number;
      present: number;
      absent: number;
      excused: number;
      attendanceRate: number;
    };
    attendanceCorrelation: Array<{
      cohort: string;
      playerCount: number;
      avgAssessmentScore: number | null;
      avgCaps: number;
    }>;
  };
  development: {
    assessments: {
      totalEvaluations: number;
      evaluatedPlayersCount: number;
      activeRosterCount: number;
      coverageRate: number;
      currentTerm: AssessmentPillarSummary | null;
      previousTerm: AssessmentPillarSummary | null;
      deltas: {
        technique: number;
        insight: number;
        speed: number;
        overall: number;
      } | null;
      strongestPillar: string | null;
      weakestPillar: string | null;
      weakestSubMetric: { name: string; score: number } | null;
      byCategory: Array<{
        categoryName: string;
        count: number;
        techniqueAvg: number;
        insightAvg: number;
        speedAvg: number;
        overallAvg: number;
      }>;
    };
    physical: {
      measuredPlayersCount: number;
      coverageRate: number;
      avgHeightCm: number | null;
      avgWeightKg: number | null;
      avgSpeedKmh: number | null;
      peakSpeedKmh: number | null;
      byCategory: Array<{
        categoryName: string;
        playerCount: number;
        avgHeightCm: number | null;
        avgWeightKg: number | null;
        avgSpeedKmh: number | null;
        peakSpeedKmh: number | null;
      }>;
    };
  };
  centres: Array<{
    centreId: number;
    centreCode: string;
    centreName: string;
    activePlayers: number;
    matchesPlayed: number;
    wins: number;
    draws: number;
    losses: number;
    winRate: number;
    goalsFor: number;
    goalsAgainst: number;
    trainingSessionsCount: number;
    playerAttendanceRate: number;
    injuryRate: number;
    coachAttendanceRate: number;
    avgAssessmentScore: number | null;
    assessmentCoverageRate: number;
    avgSpeedKmh: number | null;
  }>;
}

export interface TeamPerformanceFilterParams {
  termId?: number;
  sessionId?: number;
  centreId?: number;
  categoryId?: number;
  matchType?: string;
  dateFrom?: string;
  dateTo?: string;
  allTime?: boolean;
}

export const fetchTeamPerformanceOverview = async (
  params: TeamPerformanceFilterParams = {}
): Promise<TeamPerformanceOverview> => {
  const query: Record<string, string | number | boolean> = {};
  if (params.allTime) {
    query.allTime = true;
  } else {
    if (params.termId) query.termId = params.termId;
    if (params.sessionId) query.sessionId = params.sessionId;
    if (params.dateFrom) query.dateFrom = params.dateFrom;
    if (params.dateTo) query.dateTo = params.dateTo;
  }
  if (params.centreId) query.centreId = params.centreId;
  if (params.categoryId) query.categoryId = params.categoryId;
  if (params.matchType && params.matchType !== 'ALL') query.matchType = params.matchType;

  const res = await apiClient.get('/admin/performance/overview', { params: query });
  return res.data?.body;
};
