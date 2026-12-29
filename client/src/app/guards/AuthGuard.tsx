import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/features/auth/hooks/useAuth';

export function AuthGuard() {
  const { session, recovery } = useAuth();
  if (!session) return <Navigate to="/sign-in" replace />;
  if (recovery) return <Navigate to="/reset-password" replace />;
  return <Outlet />;
}

export function GuestGuard() {
  const { session, returnTo, recovery } = useAuth();
  return session ? (
    <Navigate to={recovery ? '/reset-password' : returnTo} replace />
  ) : (
    <Outlet />
  );
}
