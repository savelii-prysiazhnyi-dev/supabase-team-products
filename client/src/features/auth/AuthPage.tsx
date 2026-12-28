import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../../components/layouts/AuthLayout';
import { callbackUrl, recoveryUrl, supabase } from '../../lib/supabase';

function PasswordField({
  label,
  value,
  change,
  newPassword = false,
  forgot = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  newPassword?: boolean;
  forgot?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <div>
      <Label htmlFor={id} style={{ display: 'inline' }}>
        {label}
      </Label>
      {forgot && (
        <Link className="forgot" to="/forgot-password">
          Forgot password?
        </Link>
      )}
      <span className="password-field">
        <Input
          id={id}
          required
          type={visible ? 'text' : 'password'}
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          value={value}
          onChange={e => change(e.target.value)}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
    </div>
  );
}

// Adapted from the Supabase UI React password-based authentication block.
// https://supabase.com/library/docs/react/password-based-auth
export function AuthPage({
  mode,
  finishRecovery,
}: {
  mode: 'sign-in' | 'sign-up' | 'forgot-password' | 'reset-password';
  finishRecovery?: () => void;
}) {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const signup = mode === 'sign-up',
    forgot = mode === 'forgot-password',
    reset = mode === 'reset-password';
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (
      (signup || reset) &&
      (password.length < 8 || password !== confirmation)
    ) {
      setError(
        password.length < 8
          ? 'Use at least 8 characters.'
          : 'Passwords must match.',
      );
      return;
    }
    setPending(true);
    try {
      const auth = supabase!.auth;
      if (forgot) {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: recoveryUrl(),
        });
        if (error) throw error;
        nav('/reset-email-sent', { state: { email } });
      } else if (reset) {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        finishRecovery?.();
        nav('/');
      } else if (signup) {
        const { error } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callbackUrl() },
        });
        if (error) throw error;
        nav('/verify-email', { state: { email } });
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error?.code === 'email_not_confirmed') {
          nav('/verify-email', { state: { email } });
          return;
        }
        if (error) throw error;
        nav('/');
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Request failed. Try again.',
      );
    } finally {
      setPending(false);
    }
  }
  async function google() {
    setPending(true);
    try {
      const { error } = await supabase!.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callbackUrl() },
      });
      if (error) throw error;
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Google sign-in failed.',
      );
      setPending(false);
    }
  }
  return (
    <AuthLayout>
      <h1>
        {signup
          ? 'Create an account'
          : forgot
            ? 'Forgot password?'
            : reset
              ? 'Set a new password'
              : 'Welcome back'}
      </h1>
      <p className="subtitle">
        {signup
          ? 'Start managing products with your team.'
          : forgot
            ? 'Enter your email to receive a reset link.'
            : reset
              ? 'Choose a new password for your account.'
              : 'Sign in to your account.'}
      </p>
      <form onSubmit={submit}>
        {!reset && (
          <Label>
            Email
            <Input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="john@example.com"
            />
          </Label>
        )}
        {!forgot && (
          <PasswordField
            label={reset ? 'New password' : 'Password'}
            value={password}
            change={setPassword}
            newPassword={signup || reset}
            forgot={!signup && !reset}
          />
        )}
        {signup && (
          <p className="checklist">
            {password.length >= 8 ? '✓' : '○'} At least 8 characters
          </p>
        )}
        {(signup || reset) && (
          <PasswordField
            label="Confirm password"
            value={confirmation}
            change={setConfirmation}
            newPassword
          />
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={pending}>
          {pending
            ? 'Please wait…'
            : signup
              ? 'Sign up'
              : forgot
                ? 'Send reset link'
                : reset
                  ? 'Save password'
                  : 'Sign in'}
        </button>
      </form>
      {!forgot && !reset && (
        <>
          <div className="divider">or</div>
          <button className="secondary" disabled={pending} onClick={google}>
            G Continue with Google
          </button>
        </>
      )}
      {!reset && (
        <p className="center link-row">
          {forgot ? (
            <Link to="/sign-in">Back to sign in</Link>
          ) : signup ? (
            <>
              Already have an account? <Link to="/sign-in">Sign in</Link>
            </>
          ) : (
            <>
              Don't have an account? <Link to="/sign-up">Sign up</Link>
            </>
          )}
        </p>
      )}
    </AuthLayout>
  );
}

export function EmailPage({
  email,
  recovery,
}: {
  email: string;
  recovery: boolean;
}) {
  const [seconds, setSeconds] = useState(60);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(
      () => setSeconds(s => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  async function resend() {
    setPending(true);
    setError('');
    try {
      const result = recovery
        ? await supabase!.auth.resetPasswordForEmail(email, {
            redirectTo: recoveryUrl(),
          })
        : await supabase!.auth.resend({
            type: 'signup',
            email,
            options: { emailRedirectTo: callbackUrl() },
          });
      if (result.error) throw result.error;
      setSeconds(60);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Could not resend email.',
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <AuthLayout>
      <h1>Check your email</h1>
      <p className="subtitle">We sent a link to {email}.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        className="primary"
        disabled={seconds > 0 || pending}
        onClick={resend}
      >
        Resend email{seconds > 0 ? ` (${seconds}s)` : ''}
      </button>
      <p className="center link-row">
        <Link to="/sign-in">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}
