import { Link, useNavigate } from 'react-router';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Field } from '@/components/ui/Field';
import { AuthForm } from '../components/AuthForm';
import { PasswordField } from '../components/PasswordField';
import { authApi } from '../api/authApi';
import { credentialsSchema } from '../schemas/auth';
import { useAuthForm } from '../hooks/useAuthForm';

export function SignInPage() {
  const navigate = useNavigate();
  const { register, onSubmit, errors, isSubmitting } = useAuthForm(
    credentialsSchema,
    async data => {
      if ((await authApi.signIn(data)) === 'unconfirmed')
        await navigate('/verify-email', { state: { email: data.email } });
    },
  );
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your account.">
      <AuthForm
        onSubmit={onSubmit}
        pending={isSubmitting}
        error={errors.root?.message}
        submit="Sign in"
        google
        footer={
          <>
            Don't have an account? <Link to="/sign-up">Sign up</Link>
          </>
        }
      >
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="john@example.com"
          {...register('email')}
          error={errors.email?.message}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          {...register('password')}
          error={errors.password?.message}
          action={<Link to="/forgot-password">Forgot password?</Link>}
        />
      </AuthForm>
    </AuthLayout>
  );
}
