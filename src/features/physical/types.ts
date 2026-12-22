export interface PhysicalRecordDto {
  id: number;
  playerDbId: number | null;
  playerId: string | null;
  playerName: string;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  recordedDate: string;
  recordedByName: string;
  weightKg: number | null;
  heightCm: number | null;
  speedKmh: number | null;
  bmi: number | null;
  notes: string | null;
  createdAt?: string;
}

export interface MetricDataPoint {
  id: number;
  date: string;
  value: number;
  notes: string | null;
  recordedByName: string;
}

export interface MetricSummary {
  count: number;
  latest: { value: number; date: string; recordId: number } | null;
  previous: { value: number; date: string; recordId: number } | null;
  baseline: { value: number; date: string; recordId: number } | null;
  changeFromPrevious: number | null;
  changeFromBaseline: number | null;
  percentChangeFromBaseline: number | null;
  min: number | null;
  max: number | null;
}

export interface PlayerDevelopmentSummary {
  totalRecords: number;
  lastRecordedDate: string | null;
  latestBmi: number | null;
  metrics: {
    weight: MetricSummary;
    height: MetricSummary;
    speed: MetricSummary;
  };
  series: {
    weight: MetricDataPoint[];
    height: MetricDataPoint[];
    speed: MetricDataPoint[];
  };
  records: PhysicalRecordDto[];
}

export interface PlayerDevelopmentResponse extends PlayerDevelopmentSummary {
  player: {
    id: number;
    playerId: string;
    playerName: string;
    category: string;
    centreId: number | null;
    centreCode: string | null;
    centreName: string | null;
    passportUrl: string | null;
  };
}

export interface PlayerProgressOverviewRow {
  playerDbId: number;
  playerId: string;
  playerName: string;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  passportUrl: string | null;
  totalRecords: number;
  lastRecordedDate: string | null;
  latestBmi: number | null;
  weight: MetricSummary;
  height: MetricSummary;
  speed: MetricSummary;
}

export interface EligiblePhysicalPlayer {
  id: number;
  playerId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  latestWeightKg: number | null;
  latestHeightCm: number | null;
  latestSpeedKmh: number | null;
  lastRecordedDate: string | null;
}

export const formatDelta = (delta: number | null | undefined, unit: string): string => {
  if (delta === null || delta === undefined) return '—';
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(delta % 1 === 0 ? 0 : 2)} ${unit}`;
};

export const formatMetricValue = (val: number | null | undefined, unit: string): string => {
  if (val === null || val === undefined) return '—';
  return `${Number(val).toFixed(Number(val) % 1 === 0 ? 0 : 2)} ${unit}`;
};
