import { Link, Navigate, useLocation } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/Button';
import { authApi } from '../api/authApi';
import { useResendCountdown } from '../hooks/useResendCountdown';

export function EmailPage({ recovery = false }: { recovery?: boolean }) {
  const { state } = useLocation();
  const { seconds, restart } = useResendCountdown();
  const resend = useMutation({
    mutationFn: recovery ? authApi.requestReset : authApi.resend,
    onSuccess: restart,
  });
  if (typeof state?.email !== 'string')
    return <Navigate to={recovery ? '/forgot-password' : '/sign-in'} replace />;
  return (
    <AuthLayout
      title="Check your email"
      subtitle={`We sent a link to ${state.email}.`}
    >
      {resend.error && <p role="alert">{resend.error.message}</p>}
      <Button
        disabled={seconds > 0}
        pending={resend.isPending}
        onClick={() => resend.mutate(state.email)}
      >
        Resend email{seconds > 0 && ` (${seconds}s)`}
      </Button>
      <Link className="block mt-6 text-center" to="/sign-in">
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
