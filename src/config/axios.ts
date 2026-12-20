import axios from 'axios';
import {
  getAuthToken,
  getRawAuthToken,
  touchSessionActivity,
  terminateSession,
} from '../utils/authSession';

// Vite reads the .env file variable here. Fallback defaults to localhost if undefined.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically inject Bearer Token into requests
apiClient.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
      touchSessionActivity();
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Intercept global response failures (e.g., 401 Unauthorized / expired session)
apiClient.interceptors.response.use(
  (response) => {
    if (getRawAuthToken()) {
      touchSessionActivity();
    }
    return response;
  },
  (error) => {
    const requestUrl: string = error?.config?.url || '';
    const isAuthAttempt = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/logout');

    if (error.response && error.response.status === 401 && !isAuthAttempt) {
      const hadSession = Boolean(getRawAuthToken());
      void terminateSession({
        callBackend: false,
        notifyMessage: hadSession
          ? error.response?.data?.message || 'Your session expired due to inactivity. Please sign in again.'
          : undefined,
        redirectToLogin: true,
      });
    }
    return Promise.reject(error);
  }
);