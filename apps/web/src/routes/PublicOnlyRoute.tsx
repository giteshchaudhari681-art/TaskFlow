import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

const getSafeRedirectTarget = (state: unknown): string => {
  const from = (state as LocationState | null)?.from;
  const pathname = from?.pathname;
  if (
    typeof pathname === 'string' &&
    pathname.startsWith('/') &&
    !pathname.startsWith('//') &&
    pathname !== '/login' &&
    pathname !== '/register'
  ) {
    return `${pathname}${from?.search || ''}${from?.hash || ''}`;
  }
  return '/dashboard';
};

export const PublicOnlyRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        className="min-h-screen w-full bg-[#070707] flex items-center justify-center text-[#9c948a] text-sm"
        data-testid="auth-loading"
      >
        Verifying session…
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getSafeRedirectTarget(location.state)} replace />;
  }

  return <Outlet />;
};
