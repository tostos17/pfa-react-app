import axios from 'axios';
import type { AuthUser } from '../types/auth';
import { notify } from '../config/notifications';

export const DEFAULT_SESSION_INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

const TOKEN_KEY = 'pfa_token';
const USER_KEY = 'pfa_user';
const LAST_ACTIVITY_KEY = 'pfa_last_activity';
const TIMEOUT_KEY = 'pfa_session_timeout_ms';
const SELECTED_CENTRE_KEY = 'pfa_selected_centre_id';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

let isTerminating = false;

const purgeLegacyLocalStorage = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    localStorage.removeItem(TIMEOUT_KEY);
  } catch {
    // Ignore storage access errors in restricted browser modes
  }
};

// Immediately clear any persisted legacy localStorage tokens from prior versions
purgeLegacyLocalStorage();

export const getSessionTimeoutMs = (): number => {
  try {
    const raw = sessionStorage.getItem(TIMEOUT_KEY);
    const parsed = raw ? parseInt(raw, 10) : NaN;
    if (!Number.isNaN(parsed) && parsed > 0) {
      return parsed;
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_SESSION_INACTIVITY_TIMEOUT_MS;
};

export const getLastActivityTimestamp = (): number | null => {
  try {
    const raw = sessionStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = parseInt(raw, 10);
    return Number.isNaN(parsed) ? null : parsed;
  } catch {
    return null;
  }
};

export const isSessionInactive = (now: number = Date.now()): boolean => {
  const lastActivity = getLastActivityTimestamp();
  if (lastActivity === null) {
    return false;
  }
  return now - lastActivity >= getSessionTimeoutMs();
};

export const getRemainingSessionMs = (now: number = Date.now()): number => {
  const lastActivity = getLastActivityTimestamp();
  if (lastActivity === null) {
    return 0;
  }
  return Math.max(0, getSessionTimeoutMs() - (now - lastActivity));
};

export const clearAuthSession = (): void => {
  purgeLegacyLocalStorage();
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(LAST_ACTIVITY_KEY);
    sessionStorage.removeItem(TIMEOUT_KEY);
    sessionStorage.removeItem(SELECTED_CENTRE_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const setAuthSession = (token: string, user: AuthUser, timeoutMs?: number): void => {
  purgeLegacyLocalStorage();
  const effectiveTimeout =
    typeof timeoutMs === 'number' && timeoutMs > 0
      ? timeoutMs
      : DEFAULT_SESSION_INACTIVITY_TIMEOUT_MS;

  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  sessionStorage.setItem(TIMEOUT_KEY, String(effectiveTimeout));
};

export const touchSessionActivity = (now: number = Date.now()): void => {
  try {
    if (sessionStorage.getItem(TOKEN_KEY)) {
      sessionStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    }
  } catch {
    // Ignore storage errors
  }
};

export const getRawAuthToken = (): string | null => {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const getAuthToken = (): string | null => {
  const token = getRawAuthToken();
  if (!token) {
    return null;
  }

  if (isSessionInactive()) {
    clearAuthSession();
    return null;
  }

  return token;
};

export const getAuthUser = (): AuthUser | null => {
  if (!getAuthToken()) {
    return null;
  }

  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    clearAuthSession();
    return null;
  }
};

export const updateAuthUser = (user: AuthUser): void => {
  try {
    if (sessionStorage.getItem(TOKEN_KEY)) {
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      touchSessionActivity();
    }
  } catch {
    // Ignore storage errors
  }
};

export const sendSessionHeartbeat = async (): Promise<boolean> => {
  const token = getAuthToken();
  if (!token) {
    return false;
  }

  try {
    await axios.post(
      `${API_BASE_URL}/auth/heartbeat`,
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return true;
  } catch (error: any) {
    if (error?.response?.status === 401) {
      await terminateSession({
        callBackend: false,
        notifyMessage: 'Your session expired due to inactivity. Please sign in again.',
        redirectToLogin: true,
      });
    }
    return false;
  }
};

export interface TerminateSessionOptions {
  callBackend?: boolean;
  notifyMessage?: string;
  redirectToLogin?: boolean;
}

export const terminateSession = async (options: TerminateSessionOptions = {}): Promise<void> => {
  const { callBackend = true, notifyMessage, redirectToLogin = true } = options;

  if (isTerminating) {
    return;
  }
  isTerminating = true;

  try {
    const token = getRawAuthToken();
    clearAuthSession();

    if (callBackend && token) {
      try {
        await axios.post(
          `${API_BASE_URL}/auth/logout`,
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            timeout: 3000,
          }
        );
      } catch {
        // Best-effort backend session revocation
      }
    }

    if (notifyMessage) {
      notify.info(notifyMessage);
    }

    if (redirectToLogin && window.location.pathname !== '/login') {
      window.location.replace('/login');
    }
  } finally {
    isTerminating = false;
  }
};
