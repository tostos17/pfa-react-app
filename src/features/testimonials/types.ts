export type TestimonialStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface PublicTestimonial {
  id: number;
  authorName: string;
  authorRole: string | null;
  authorAvatarUrl: string | null;
  playerCategory: string | null;
  headline: string | null;
  content: string;
  rating: number;
  isFeatured: boolean;
  isVerifiedParent: boolean;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  displayOrder: number;
  createdAt: string;
}

export interface AdminTestimonial extends PublicTestimonial {
  parentId: number | null;
  parentFullName: string | null;
  status: TestimonialStatus;
  isActive: boolean;
  consentGiven: boolean;
  moderationNote: string | null;
  reviewedByUserId: number | null;
  reviewedAt: string | null;
  updatedAt: string;
  isPubliclyVisible: boolean;
}

export interface TestimonialSummaryStats {
  total: number;
  live: number;
  approved: number;
  pending: number;
  rejected: number;
  featured: number;
  averageRating: number;
}

export interface PublicTestimonialCentreSummary {
  id: number;
  code: string;
  name: string;
  count: number;
}

export interface PublicTestimonialsResponse {
  items: PublicTestimonial[];
  summary: {
    totalApproved: number;
    averageRating: number;
    centres: PublicTestimonialCentreSummary[];
  };
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ParentTestimonialsResponse {
  items: AdminTestimonial[];
  defaults: {
    authorName: string;
    authorRole: string;
    centreId: number | null;
    playerCategory: string | null;
    centres: Array<{ id: number; code: string; name: string }>;
    categories: string[];
  };
  limits: {
    maxPerParent: number;
    used: number;
    remaining: number;
  };
}

export interface AdminTestimonialsResponse {
  items: AdminTestimonial[];
  summary: TestimonialSummaryStats;
}
