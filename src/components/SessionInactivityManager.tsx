import React, { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnalyticsTracker } from './AnalyticsTracker';
import {
  getRawAuthToken,
  isSessionInactive,
  touchSessionActivity,
  sendSessionHeartbeat,
  terminateSession,
} from '../utils/authSession';

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'click',
];

const ACTIVITY_WRITE_THROTTLE_MS = 1000;
const CHECK_INTERVAL_MS = 5000;
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000; // Keep backend session alive every 2m while user is active

export const SessionInactivityManager: React.FC = () => {
  const location = useLocation();
  const lastWriteRef = useRef<number>(0);
  const lastHeartbeatRef = useRef<number>(Date.now());
  const interactedSinceHeartbeatRef = useRef<boolean>(false);

  useEffect(() => {
    const checkExpiration = () => {
      const token = getRawAuthToken();
      if (!token) {
        return;
      }

      if (isSessionInactive()) {
        void terminateSession({
          callBackend: true,
          notifyMessage: 'You have been logged out after 5 minutes of inactivity.',
          redirectToLogin: true,
        });
      }
    };

    const handleUserActivity = () => {
      const token = getRawAuthToken();
      if (!token) {
        return;
      }

      const now = Date.now();
      if (isSessionInactive(now)) {
        void terminateSession({
          callBackend: true,
          notifyMessage: 'You have been logged out after 5 minutes of inactivity.',
          redirectToLogin: true,
        });
        return;
      }

      interactedSinceHeartbeatRef.current = true;

      if (now - lastWriteRef.current >= ACTIVITY_WRITE_THROTTLE_MS) {
        lastWriteRef.current = now;
        touchSessionActivity(now);
      }

      if (now - lastHeartbeatRef.current >= HEARTBEAT_INTERVAL_MS) {
        lastHeartbeatRef.current = now;
        interactedSinceHeartbeatRef.current = false;
        void sendSessionHeartbeat();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkExpiration();
      }
    };

    // Immediate check on route change / mount
    checkExpiration();

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, handleUserActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    const intervalId = window.setInterval(() => {
      const token = getRawAuthToken();
      if (!token) {
        return;
      }

      const now = Date.now();
      if (isSessionInactive(now)) {
        void terminateSession({
          callBackend: true,
          notifyMessage: 'You have been logged out after 5 minutes of inactivity.',
          redirectToLogin: true,
        });
        return;
      }

      // Send heartbeat only if user actively interacted since the last heartbeat
      if (
        interactedSinceHeartbeatRef.current &&
        now - lastHeartbeatRef.current >= HEARTBEAT_INTERVAL_MS
      ) {
        lastHeartbeatRef.current = now;
        interactedSinceHeartbeatRef.current = false;
        void sendSessionHeartbeat();
      }
    }, CHECK_INTERVAL_MS);

    return () => {
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, handleUserActivity);
      }
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [location.pathname]);

  return (
    <>
      <AnalyticsTracker />
      <Outlet />
    </>
  );
};
