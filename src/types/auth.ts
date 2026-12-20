export interface AuthUser {
  username: string;
  fullName: string;
  roles: string[];
  profilePictureUrl?: string;
  associatedId?: number;
  requirePasswordChange: boolean;
  centreId?: number | null;
  centreName?: string | null;
}

export interface LoginResponse {
  token: string;
  username: string;
  fullName: string;
  roles: string[];
  profilePictureUrl?: string;
  associatedId?: number;
  requirePasswordChange: boolean;
  centreId?: number | null;
  centreName?: string | null;
  sessionTimeoutMs?: number;
  sessionExpiresAt?: number;
}