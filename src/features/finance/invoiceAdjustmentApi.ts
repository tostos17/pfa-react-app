import { apiClient } from '../../config/axios';

export type InvoiceAdjustmentType =
  | 'LATE_ENROLLMENT'
  | 'PARTIAL_WAIVER'
  | 'FULL_WAIVER'
  | 'MEDICAL_LEAVE'
  | 'HARDSHIP'
  | 'BILLING_CORRECTION'
  | 'REVERSAL'
  | 'OTHER';

export type InvoiceAdjustmentCalculationMode =
  | 'FIXED_AMOUNT'
  | 'PERCENTAGE'
  | 'TARGET_AMOUNT'
  | 'PRORATED'
  | 'FULL_WAIVER'
  | 'REVERSAL';

export interface InvoiceAdjustmentRecord {
  id: number;
  invoiceId: number | null;
  type: InvoiceAdjustmentType;
  calculationMode: InvoiceAdjustmentCalculationMode;
  amount: number;
  reason: string;
  metadata?: Record<string, any> | null;
  reversedAdjustmentId: number | null;
  reversed: boolean;
  appliedByUserId: number | null;
  appliedByUsername: string | null;
  createdAt: string;
}

export interface ProrationPreviewResponse {
  invoiceId: number;
  category: string;
  status: string;
  termName: string;
  sessionName: string | null;
  playerName: string;
  termStartDate: string;
  termEndDate: string;
  effectiveDate: string;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  totalWeeks: number;
  remainingWeeks: number;
  remainingRatio: number;
  isLateEnrollment: boolean;
  grossAmount: number;
  discountAmount: number;
  currentAdjustmentAmount: number;
  currentTotalAmount: number;
  alreadyPaid: number;
  roundingIncrement: number;
  unroundedTargetAmount: number;
  suggestedTargetAmount: number;
  suggestedAdjustmentAmount: number;
  resultingAmountDue: number;
  resultingStatus: 'UNSETTLED' | 'PARTIALLY_PAID' | 'SETTLED' | 'WAIVED';
  termDatesMatchSessionBounds: boolean;
  warning: string | null;
}

export interface ApplyInvoiceAdjustmentPayload {
  type?: Exclude<InvoiceAdjustmentType, 'REVERSAL'>;
  calculationMode?: Exclude<InvoiceAdjustmentCalculationMode, 'REVERSAL'>;
  amount?: number;
  targetAmount?: number;
  percent?: number;
  waiveFull?: boolean;
  prorate?: boolean;
  effectiveDate?: string;
  roundingIncrement?: number;
  reason: string;
}

export const ADJUSTMENT_TYPE_LABELS: Record<InvoiceAdjustmentType, string> = {
  LATE_ENROLLMENT: 'Late Enrollment',
  PARTIAL_WAIVER: 'Partial Waiver',
  FULL_WAIVER: 'Full Waiver',
  MEDICAL_LEAVE: 'Medical / Injury Leave',
  HARDSHIP: 'Financial Hardship',
  BILLING_CORRECTION: 'Billing Correction',
  REVERSAL: 'Reversal',
  OTHER: 'Other',
};

export const ADJUSTMENT_TYPE_OPTIONS: Array<{
  value: Exclude<InvoiceAdjustmentType, 'REVERSAL'>;
  label: string;
}> = [
  { value: 'LATE_ENROLLMENT', label: 'Late Enrollment' },
  { value: 'PARTIAL_WAIVER', label: 'Partial Waiver' },
  { value: 'FULL_WAIVER', label: 'Full Waiver' },
  { value: 'MEDICAL_LEAVE', label: 'Medical / Injury Leave' },
  { value: 'HARDSHIP', label: 'Financial Hardship' },
  { value: 'BILLING_CORRECTION', label: 'Billing Correction' },
  { value: 'OTHER', label: 'Other' },
];

export const fetchInvoiceProrationPreview = async (
  invoiceId: number,
  params?: { effectiveDate?: string; roundingIncrement?: number }
): Promise<ProrationPreviewResponse> => {
  const response = await apiClient.get(`/finance/invoices/${invoiceId}/proration-preview`, {
    params: {
      ...(params?.effectiveDate ? { effectiveDate: params.effectiveDate } : {}),
      ...(params?.roundingIncrement !== undefined ? { roundingIncrement: params.roundingIncrement } : {}),
    },
  });
  return response.data?.body;
};

export const fetchInvoiceAdjustments = async (
  invoiceId: number
): Promise<InvoiceAdjustmentRecord[]> => {
  const response = await apiClient.get(`/finance/invoices/${invoiceId}/adjustments`);
  return Array.isArray(response.data?.body) ? response.data.body : [];
};

export const applyInvoiceAdjustment = async (
  invoiceId: number,
  payload: ApplyInvoiceAdjustmentPayload
): Promise<{ adjustment: InvoiceAdjustmentRecord; invoice: any }> => {
  const response = await apiClient.post(`/finance/invoices/${invoiceId}/adjustments`, payload);
  return response.data?.body;
};

export const reverseInvoiceAdjustment = async (
  invoiceId: number,
  adjustmentId: number,
  reason: string
): Promise<{ reversal: InvoiceAdjustmentRecord; invoice: any }> => {
  const response = await apiClient.post(
    `/finance/invoices/${invoiceId}/adjustments/${adjustmentId}/reverse`,
    { reason }
  );
  return response.data?.body;
};
