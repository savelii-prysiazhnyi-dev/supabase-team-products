import { Link, Navigate, useLocation } from 'react-router';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { useAuth } from '../hooks/useAuth';

export function AuthCallbackPage({ expired = false }: { expired?: boolean }) {
  const { session } = useAuth();
  const { hash, search } = useLocation();
  const params = new URLSearchParams(hash.slice(1) || search);
  const isExpired = expired || params.get('error_code') === 'otp_expired';
  if (session && !params.has('error') && !expired)
    return <Navigate to="/" replace />;
  if (hash || search)
    return (
      <Navigate to={isExpired ? '/reset-password' : '/auth/callback'} replace />
    );
  return (
    <AuthLayout
      title={isExpired ? 'Link expired' : 'Sign-in cancelled'}
      subtitle={
        isExpired
          ? 'Request another password reset link.'
          : 'Try signing in again.'
      }
    >
      {isExpired && (
        <Link className="block mb-4" to="/forgot-password">
          Request new link
        </Link>
      )}
      <Link to="/sign-in">Back to sign in</Link>
    </AuthLayout>
  );
}
