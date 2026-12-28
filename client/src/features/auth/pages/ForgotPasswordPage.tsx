import { Link, useNavigate } from 'react-router';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Field } from '@/components/ui/Field';
import { AuthForm } from '../components/AuthForm';
import { authApi } from '../api/authApi';
import { emailSchema } from '../schemas/auth';
import { useAuthForm } from '../hooks/useAuthForm';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { register, onSubmit, errors, isSubmitting } = useAuthForm(
    emailSchema,
    async ({ email }) => {
      await authApi.requestReset(email);
      await navigate('/reset-email-sent', { state: { email } });
    },
  );
  return (
    <AuthLayout
      title="Forgot password?"
      subtitle="Enter your email to receive a reset link."
    >
      <AuthForm
        onSubmit={onSubmit}
        pending={isSubmitting}
        error={errors.root?.message}
        submit="Send reset link"
        footer={<Link to="/sign-in">Back to sign in</Link>}
      >
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          {...register('email')}
          error={errors.email?.message}
        />
      </AuthForm>
    </AuthLayout>
  );
}
