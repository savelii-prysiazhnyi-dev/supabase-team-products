import { Navigate } from 'react-router';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { AuthForm } from '../components/AuthForm';
import { PasswordField } from '../components/PasswordField';
import { authApi } from '../api/authApi';
import { passwordSchema } from '../schemas/auth';
import { useAuthForm } from '../hooks/useAuthForm';
import { useAuth } from '../hooks/useAuth';
import { useCallbackError } from '../hooks/useCallbackError';
import { AuthCallbackPage } from './AuthCallbackPage';

export function ResetPasswordPage() {
  const { session, recovery, finishRecovery, returnTo } = useAuth();
  const failure = useCallbackError();
  const { register, onSubmit, errors, isSubmitting } = useAuthForm(
    passwordSchema,
    async ({ password }) => {
      await authApi.changePassword(password);
      finishRecovery();
    },
  );
  if (!session || failure.failed)
    return (
      <AuthCallbackPage flow="recovery" expired={!session && !failure.failed} />
    );
  if (!recovery) return <Navigate to={returnTo} replace />;
  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a new password for your account."
    >
      <AuthForm
        onSubmit={onSubmit}
        pending={isSubmitting}
        error={errors.root?.message}
        submit="Save password"
      >
        <PasswordField
          label="New password"
          {...register('password')}
          error={errors.password?.message}
        />
        <PasswordField
          label="Confirm password"
          {...register('confirmation')}
          error={errors.confirmation?.message}
        />
      </AuthForm>
    </AuthLayout>
  );
}
