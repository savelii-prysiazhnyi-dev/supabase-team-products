import { Link, Navigate, useLocation } from 'react-router';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/Button';
import { useAuth } from '../hooks/useAuth';

export function useCallbackError() {
  const { hash, search, state } = useLocation();
  const params = new URLSearchParams(search);
  for (const [key, value] of new URLSearchParams(hash.slice(1)))
    params.set(key, value);
  const urlError = params.has('error') || params.has('error_code');
  return {
    urlError,
    failed: urlError || state?.callbackError === true,
    expired:
      params.get('error_code') === 'otp_expired' || state?.expired === true,
  };
}

export function AuthCallbackPage({
  flow = 'google',
  expired = false,
}: {
  flow?: 'google' | 'verification' | 'recovery';
  expired?: boolean;
}) {
  const { session, returnTo, signOut } = useAuth();
  const { pathname, hash, search } = useLocation();
  const failure = useCallbackError();
  const isExpired = expired || failure.expired;
  if (hash || search) {
    return (
      <Navigate
        to={pathname}
        replace
        state={{ callbackError: failure.failed, expired: isExpired }}
      />
    );
  }
  if (session && !failure.failed && !expired)
    return <Navigate to={returnTo} replace />;
  const verification =
    flow === 'verification' || (flow === 'google' && isExpired);
  return (
    <AuthLayout
      title={isExpired ? 'Link expired' : 'Sign-in cancelled'}
      subtitle={
        verification
          ? 'Sign in to request another verification email.'
          : flow === 'recovery'
            ? 'Request another password reset link.'
            : 'Try signing in again.'
      }
    >
      {session ? (
        <>
          <Link className="block mb-4" to={returnTo}>
            Back to workspace
          </Link>
          <Button variant="secondary" onClick={signOut}>
            Sign out to try again
          </Button>
        </>
      ) : (
        <>
          {flow === 'recovery' && (
            <Link className="block mb-4" to="/forgot-password">
              Request new link
            </Link>
          )}
          <Link to="/sign-in">Back to sign in</Link>
        </>
      )}
    </AuthLayout>
  );
}
