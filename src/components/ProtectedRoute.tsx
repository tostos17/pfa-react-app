import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { hasAnyRole } from '../utils/authRoles';
import { getAuthToken, getAuthUser } from '../utils/authSession';

interface ProtectedRouteProps {
  allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
  const token = getAuthToken();
  const user = getAuthUser();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // 1. Force Password Change Interception
  if (user.requirePasswordChange) {
    return <Navigate to="/change-password" replace />;
  }

  // 2. Role-Based Access Control (RBAC) Guard
  if (allowedRoles && !hasAnyRole(user.roles, allowedRoles)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};