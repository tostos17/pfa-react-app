import { message } from 'antd';
import { apiClient } from '../../config/axios';
import { getAuthToken } from '../../utils/authSession';

export interface ConsentFormCentreDto {
  id: number;
  code: string;
  name: string;
  address: string;
  phone: string;
}

export interface ConsentFormChildProfileDto {
  category: string;
  position: string | null;
  dominantFoot: string;
  heightCm: number;
  weightKg: number;
}

export interface ConsentFormChildDto {
  id: number;
  playerId: string;
  accountId: string | null;
  firstName: string;
  middleName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: string;
  registrationDate: string;
  email: string;
  phone: string;
  address: string;
  stateOfOrigin: string;
  country: string;
  healthy: boolean;
  healthConcernDescription: string;
  passportUrl: string | null;
  centre: ConsentFormCentreDto | null;
  profile: ConsentFormChildProfileDto | null;
}

export interface ConsentFormParentDto {
  id: number;
  title: string;
  firstName: string;
  lastName: string;
  fullName: string;
  relationship: string;
  phone: string;
  email: string;
  address: string;
  occupation: string;
  username: string;
}

export interface ConsentFormDetailDto {
  id: number;
  referenceNumber: string;
  generatedAt: string;
  child: ConsentFormChildDto;
  parent: ConsentFormParentDto;
  consent: {
    statement: string;
    mediaConsent: boolean | null;
  };
  signatureSection: {
    parentFullName: string;
    parentSignatureLabel: string;
    dateLabel: string;
    officialSignatureLabel: string;
    officialDateLabel: string;
  };
}

export interface ConsentFormSummaryDto {
  id: number;
  referenceNumber: string;
  generatedAt: string;
  playerDbId: number;
  playerId: string;
  childFullName: string;
  dateOfBirth: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  parentId: number;
  parentFullName: string;
  parentPhone: string;
  mediaConsent: boolean | null;
  printUrl: string;
}

export interface ConsentFormListResponse {
  content: ConsentFormSummaryDto[];
  pageable: {
    pageNumber: number;
    pageSize: number;
  };
  totalElements: number;
  totalPages: number;
}

export interface ConsentFormListParams {
  search?: string;
  centreId?: number | null;
  page?: number;
  size?: number;
}

export const fetchConsentForms = async (
  params: ConsentFormListParams = {}
): Promise<ConsentFormListResponse> => {
  const response = await apiClient.get('/consent-forms', {
    params: {
      search: params.search?.trim() || undefined,
      centreId: params.centreId ?? undefined,
      page: params.page ?? 0,
      size: params.size ?? 20,
    },
  });

  const body = response.data?.body || response.data;
  return {
    content: Array.isArray(body?.content) ? body.content : [],
    pageable: body?.pageable || { pageNumber: params.page ?? 0, pageSize: params.size ?? 20 },
    totalElements: Number(body?.totalElements ?? 0),
    totalPages: Number(body?.totalPages ?? 0),
  };
};

export const fetchConsentFormById = async (formId: number): Promise<ConsentFormDetailDto> => {
  const response = await apiClient.get(`/consent-forms/${formId}`);
  return response.data?.body || response.data;
};

export const fetchConsentFormByPlayer = async (
  playerIdentifier: string | number
): Promise<ConsentFormDetailDto> => {
  const response = await apiClient.get(
    `/consent-forms/player/${encodeURIComponent(String(playerIdentifier))}`
  );
  return response.data?.body || response.data;
};

export const buildConsentFormPrintUrl = (target: {
  formId?: number | null;
  playerId?: string | number | null;
}): string | null => {
  const token = getAuthToken();
  if (!token) return null;

  const baseUrl = (apiClient.defaults.baseURL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');
  const encodedToken = encodeURIComponent(token);

  if (target.formId !== undefined && target.formId !== null) {
    return `${baseUrl}/consent-forms/${target.formId}/print?token=${encodedToken}`;
  }

  if (target.playerId !== undefined && target.playerId !== null && String(target.playerId).trim() !== '') {
    return `${baseUrl}/consent-forms/player/${encodeURIComponent(String(target.playerId))}/print?token=${encodedToken}`;
  }

  return null;
};

export const openConsentFormPrintWindow = (target: {
  formId?: number | null;
  playerId?: string | number | null;
}): void => {
  const url = buildConsentFormPrintUrl(target);
  if (!url) {
    message.error('Unable to open printable consent form. Please ensure you are signed in.');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
};
