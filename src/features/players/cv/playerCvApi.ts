import { message } from 'antd';
import { apiClient } from '../../../config/axios';
import { getAuthToken } from '../../../utils/authSession';

export type PlayerCvTheme = 'CLASSIC_NAVY' | 'CRIMSON_ELITE' | 'SLATE_MINIMAL';

export interface PlayerCvAchievement {
  title: string;
  year: string;
  competition?: string | null;
  notes?: string | null;
}

export interface PlayerCvPreviousClub {
  clubName: string;
  startMonthYear: string;
  endMonthYear?: string | null;
  role?: string | null;
}

export interface PlayerCvEducation {
  institution: string;
  level?: string | null;
  period?: string | null;
}

export interface PlayerCvHighlightVideo {
  title: string;
  url: string;
}

export interface PlayerCvSectionConfig {
  showPhoto: boolean;
  showPersonalContact: boolean;
  showPhysicalMetrics: boolean;
  showAssessments: boolean;
  showTrainingAttendance: boolean;
  showDiscipline: boolean;
  showAchievements: boolean;
  showPreviousClubs: boolean;
  showEducation: boolean;
  showHighlightVideos: boolean;
  showCoachEndorsement: boolean;
}

export interface PlayerCvRosterItemDto {
  id: number;
  playerId: string;
  fullName: string;
  passportUrl: string | null;
  position: string | null;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  status: string;
  joinedMonthYear: string;
  joinedYearMonth: string;
  isJoinedDateOverridden: boolean;
  totalCaps: number;
  totalGoals: number;
  totalAssists: number;
  hasCustomCv: boolean;
  referenceCode: string | null;
  cvUpdatedAt: string | null;
}

export interface PlayerCvRosterResponse {
  content: PlayerCvRosterItemDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PlayerCvDto {
  player: {
    id: number;
    playerId: string;
    fullName: string;
    firstName: string;
    middleName: string;
    lastName: string;
    dateOfBirth: string;
    age: string;
    stateOfOrigin: string | null;
    country: string | null;
    passportUrl: string | null;
    status: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    parentName: string | null;
    parentPhone: string | null;
    parentEmail: string | null;
    centre: {
      id: number;
      code: string;
      name: string;
      address: string;
      phone: string;
    } | null;
    profile: {
      position: string | null;
      dominantFoot: string;
      preferredJerseyNumber: number | null;
      category: string;
      heightCm: number | null;
      weightKg: number | null;
      biography: string | null;
    };
  };
  tenure: {
    registrationDate: string;
    registrationYearMonth: string;
    joinedDateOverride: string | null;
    effectiveYearMonth: string;
    joinedMonthYear: string;
    isOverridden: boolean;
    tenureLabel: string;
  };
  stats: {
    liveCaps: number;
    starts: number;
    subAppearances: number;
    competitiveCaps: number;
    friendlyCaps: number;
    liveGoals: number;
    penaltyGoals: number;
    freekickGoals: number;
    liveAssists: number;
    legacyCaps: number;
    legacyGoals: number;
    legacyAssists: number;
    totalCaps: number;
    totalGoals: number;
    totalAssists: number;
    goalsPerMatch: number;
    yellowCards: number;
    redCards: number;
  };
  physical: {
    heightCm: number | null;
    weightKg: number | null;
    bmi: number | null;
    latestSpeedKmh: number | null;
    peakSpeedKmh: number | null;
    lastMeasuredDate: string | null;
  };
  assessments: {
    count: number;
    latestDate: string | null;
    latestAssessor: string | null;
    latestRemarks: string | null;
    latest: {
      ballControl: number;
      passing: number;
      scanning: number;
      decision: number;
      positionalPlay: number;
      sprint: number;
      agility: number;
      techniqueAvg: number;
      insightAvg: number;
      speedAvg: number;
      totalScore: number;
      overallAverage: number;
    } | null;
    careerOverallAverage: number | null;
  };
  training: {
    totalSessions: number;
    presentCount: number;
    absentCount: number;
    excusedCount: number;
    injuredCount: number;
    attendanceRate: number | null;
  };
  editorial: {
    hasCustomCv: boolean;
    referenceCode: string;
    cvPhotoUrl: string | null;
    effectivePhotoUrl: string | null;
    isCustomPhoto: boolean;
    headline: string | null;
    secondaryPositions: string[];
    playingStyle: string | null;
    coachEndorsement: string | null;
    keyStrengths: string[];
    achievements: PlayerCvAchievement[];
    previousClubs: PlayerCvPreviousClub[];
    education: PlayerCvEducation[];
    highlightVideos: PlayerCvHighlightVideo[];
    sectionConfig: PlayerCvSectionConfig;
    templateTheme: PlayerCvTheme;
    updatedAt: string | null;
  };
}

export interface UpsertPlayerCvInput {
  joinedDateOverride?: string | null;
  headline?: string | null;
  secondaryPositions?: string[];
  playingStyle?: string | null;
  coachEndorsement?: string | null;
  keyStrengths?: string[];
  achievements?: PlayerCvAchievement[];
  previousClubs?: PlayerCvPreviousClub[];
  education?: PlayerCvEducation[];
  highlightVideos?: PlayerCvHighlightVideo[];
  legacyCaps?: number;
  legacyGoals?: number;
  legacyAssists?: number;
  sectionConfig?: Partial<PlayerCvSectionConfig>;
  templateTheme?: PlayerCvTheme;
}

export interface PlayerCvRosterParams {
  search?: string;
  centreId?: number | null;
  hasCustomCv?: boolean;
  page?: number;
  size?: number;
}

export const fetchPlayerCvRoster = async (
  params: PlayerCvRosterParams = {}
): Promise<PlayerCvRosterResponse> => {
  const res = await apiClient.get('/admin/player-cvs', {
    params: {
      search: params.search?.trim() || undefined,
      centreId: params.centreId ?? undefined,
      hasCustomCv: params.hasCustomCv !== undefined ? String(params.hasCustomCv) : undefined,
      page: params.page ?? 0,
      size: params.size ?? 20,
    },
  });
  return (
    res.data?.body ?? {
      content: [],
      page: params.page ?? 0,
      size: params.size ?? 20,
      totalElements: 0,
      totalPages: 0,
    }
  );
};

export const fetchPlayerCv = async (playerIdentifier: string | number): Promise<PlayerCvDto> => {
  const res = await apiClient.get(
    `/admin/player-cvs/${encodeURIComponent(String(playerIdentifier))}`
  );
  return res.data?.body;
};

export const savePlayerCv = async (
  playerIdentifier: string | number,
  payload: UpsertPlayerCvInput
): Promise<PlayerCvDto> => {
  const res = await apiClient.put(
    `/admin/player-cvs/${encodeURIComponent(String(playerIdentifier))}`,
    payload
  );
  return res.data?.body;
};

export const uploadPlayerCvPhoto = async (
  playerIdentifier: string | number,
  file: File
): Promise<PlayerCvDto> => {
  const formData = new FormData();
  formData.append('photo', file);
  const res = await apiClient.post(
    `/admin/player-cvs/${encodeURIComponent(String(playerIdentifier))}/photo`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return res.data?.body;
};

export const removePlayerCvPhoto = async (
  playerIdentifier: string | number
): Promise<PlayerCvDto> => {
  const res = await apiClient.delete(
    `/admin/player-cvs/${encodeURIComponent(String(playerIdentifier))}/photo`
  );
  return res.data?.body;
};

export const openPlayerCvPrintWindow = (playerIdentifier: string | number): void => {
  const token = getAuthToken();
  if (!token) {
    message.error('Unable to open printable CV. Please sign in again.');
    return;
  }
  const baseUrl = (apiClient.defaults.baseURL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');
  const url = `${baseUrl}/admin/player-cvs/${encodeURIComponent(String(playerIdentifier))}/print?token=${encodeURIComponent(token)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};
