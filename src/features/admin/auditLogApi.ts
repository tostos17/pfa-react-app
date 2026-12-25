import { apiClient } from '../../config/axios';

export type AuditStatus = 'SUCCESS' | 'FAILURE';
export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface AuditLogDto {
  id: number;
  actorUserId: number | null;
  actorUsername: string | null;
  actorRole: string;
  actorRoles: string[];
  centreId: number | null;
  module: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  targetLabel: string | null;
  status: AuditStatus;
  severity: AuditSeverity;
  summary: string;
  metadata: Record<string, unknown> | null;
  httpMethod: string | null;
  requestPath: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogPageResult {
  content: AuditLogDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AuditLogSummary {
  days: number;
  totals: {
    totalEvents: number;
    successCount: number;
    failureCount: number;
    alertCount: number;
    uniqueActors: number;
  };
  byRole: Array<{ role: string; count: number }>;
  byModule: Array<{ module: string; count: number }>;
  bySeverity: Array<{ severity: string; count: number }>;
  availableActions: Array<{ action: string; module: string }>;
}

export interface AuditLogFilterParams {
  search?: string;
  role?: string;
  module?: string;
  action?: string;
  status?: string;
  severity?: string;
  centreId?: number | null;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  size?: number;
}

const buildQueryParams = (filters: AuditLogFilterParams): Record<string, string | number> => {
  const params: Record<string, string | number> = {};
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.role) params.role = filters.role;
  if (filters.module) params.module = filters.module;
  if (filters.action) params.action = filters.action;
  if (filters.status) params.status = filters.status;
  if (filters.severity) params.severity = filters.severity;
  if (filters.centreId !== undefined && filters.centreId !== null) params.centreId = filters.centreId;
  if (filters.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters.dateTo) params.dateTo = filters.dateTo;
  if (filters.page !== undefined) params.page = filters.page;
  if (filters.size !== undefined) params.size = filters.size;
  return params;
};

export const fetchAuditLogs = async (filters: AuditLogFilterParams): Promise<AuditLogPageResult> => {
  const res = await apiClient.get('/admin/audit-logs', {
    params: buildQueryParams(filters),
  });
  return res.data?.body ?? {
    content: [],
    page: filters.page ?? 0,
    size: filters.size ?? 25,
    totalElements: 0,
    totalPages: 0,
  };
};

export const fetchAuditLogSummary = async (days: number): Promise<AuditLogSummary | null> => {
  const res = await apiClient.get('/admin/audit-logs/summary', {
    params: { days },
  });
  return res.data?.body ?? null;
};

export const exportAuditLogsCsv = async (filters: AuditLogFilterParams): Promise<void> => {
  const res = await apiClient.get('/admin/audit-logs/export', {
    params: buildQueryParams({ ...filters, page: undefined, size: undefined }),
    responseType: 'blob',
  });

  const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `pfa-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
