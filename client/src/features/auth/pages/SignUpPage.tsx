import { Link, useNavigate } from 'react-router';
import { useWatch } from 'react-hook-form';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Field } from '@/components/ui/Field';
import { AuthForm } from '../components/AuthForm';
import { PasswordField } from '../components/PasswordField';
import { authApi } from '../api/authApi';
import { registrationSchema, passwordMinimum } from '../schemas/auth';
import { useAuthForm } from '../hooks/useAuthForm';

export function SignUpPage() {
  const navigate = useNavigate();
  const { register, control, onSubmit, errors, isSubmitting } = useAuthForm(
    registrationSchema,
    async data => {
      await authApi.signUp(data);
      await navigate('/verify-email', { state: { email: data.email } });
    },
  );
  const password = useWatch({ control, name: 'password', defaultValue: '' });
  return (
    <AuthLayout
      title="Create an account"
      subtitle="Start managing products with your team."
    >
      <AuthForm
        onSubmit={onSubmit}
        pending={isSubmitting}
        error={errors.root?.message}
        submit="Sign up"
        google
        footer={
          <>
            Already have an account? <Link to="/sign-in">Sign in</Link>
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
          {...register('password')}
          error={errors.password?.message}
        />
        <p className="-mt-3 text-secondary">
          {password.length >= passwordMinimum ? '✓' : '○'} At least{' '}
          {passwordMinimum} characters
        </p>
        <PasswordField
          label="Confirm password"
          {...register('confirmation')}
          error={errors.confirmation?.message}
        />
      </AuthForm>
    </AuthLayout>
  );
}
