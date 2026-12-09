import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuth } from '@/context/AuthContext';

export const LoadingScreen: React.FC<{ message?: string }> = ({
  message = 'Preparing your trail compass...',
}) => (
  <div className="flex min-h-[65vh] flex-col items-center justify-center bg-[#F7F5ED] px-4 py-20 text-center">
    <div className="animate-float-gentle">
      <BrandLogo variant="emblem" to="" className="h-20 w-20" />
    </div>
    <p className="mt-5 font-display text-base font-bold text-[#123F32]">HotSpot</p>
    <p className="mt-1 text-xs text-[#75827A]">{message}</p>
  </div>
);

export const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  requireAdmin?: boolean;
}> = ({ children, requireAdmin = false }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen message="Verifying explorer session..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
