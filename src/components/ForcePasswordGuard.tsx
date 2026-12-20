import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getAuthToken, getAuthUser } from '../utils/authSession';

export const ForcePasswordGuard: React.FC = () => {
  const token = getAuthToken();
  const user = getAuthUser();

  if (!token || !user) return <Navigate to="/login" replace />;

  return user.requirePasswordChange ? <Outlet /> : <Navigate to="/dashboard" replace />;
};