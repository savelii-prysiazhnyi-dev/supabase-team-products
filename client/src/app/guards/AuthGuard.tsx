import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/features/auth/hooks/useAuth';

export function AuthGuard() {
  const { session, recovery } = useAuth();
  if (!session) return <Navigate to="/sign-in" replace />;
  if (recovery) return <Navigate to="/reset-password" replace />;
  return <Outlet />;
}

export function GuestGuard() {
  return useAuth().session ? <Navigate to="/" replace /> : <Outlet />;
}
