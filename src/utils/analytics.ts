import { getAuthToken, getAuthUser } from './authSession';

const ANON_VISITOR_KEY = 'pfa_anon_vid';
const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

let lastTrackedPath = '';
let lastTrackedAt = 0;

const getOrCreateVisitorId = (): string => {
  try {
    const existing = localStorage.getItem(ANON_VISITOR_KEY);
    if (existing && /^[a-zA-Z0-9._:-]{6,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(ANON_VISITOR_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now().toString(36)}`;
  }
};

const sendPayload = (payload: Record<string, unknown>): void => {
  const url = `${API_BASE_URL}/public/analytics/track`;
  const token = getAuthToken();

  try {
    // Use fetch with keepalive when authenticated so Authorization header is sent;
    // otherwise prefer sendBeacon for minimal impact on navigation/unload.
    if (!token && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const ok = navigator.sendBeacon(url, blob);
      if (ok) return;
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    void fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never affect user experience if analytics fails
  }
};

export const trackPageView = (pathname: string): void => {
  const now = Date.now();
  // Deduplicate React StrictMode double-mounts / rapid duplicate route fires
  if (pathname === lastTrackedPath && now - lastTrackedAt < 2000) {
    return;
  }
  lastTrackedPath = pathname;
  lastTrackedAt = now;

  const user = getAuthUser();
  sendPayload({
    type: 'PAGE_VIEW',
    path: pathname,
    visitorId: getOrCreateVisitorId(),
    referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
    userRole: user?.roles?.[0] || null,
  });
};

export const trackEvent = (eventName: string, path?: string): void => {
  const user = getAuthUser();
  sendPayload({
    type: 'EVENT',
    eventName,
    path: path || (typeof window !== 'undefined' ? window.location.pathname : '/'),
    visitorId: getOrCreateVisitorId(),
    userRole: user?.roles?.[0] || null,
  });
};
