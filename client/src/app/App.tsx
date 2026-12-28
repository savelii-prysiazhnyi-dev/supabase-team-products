import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { AuthPage, EmailPage } from '../features/auth/AuthPage';
import { AuthLayout } from '../components/layouts/AuthLayout';
import { Onboarding } from '../features/team/Onboarding';
import { Workspace } from '../features/team/Workspace';
import { teamRequest } from '../features/team/api';

const queries = new QueryClient();
const initialParams = new URLSearchParams(
  window.location.hash.slice(1) || window.location.search,
);
const callbackError =
  initialParams.get('error_description') || initialParams.get('error');
const initialRecovery = initialParams.get('type') === 'recovery';

function SessionRoutes() {
  const cache = useQueryClient();
  const location = useLocation();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovery, setRecovery] = useState(
    initialRecovery || sessionStorage.getItem('recovery') === 'true',
  );
  const [error, setError] = useState('');
  useEffect(() => {
    let priorId: string | undefined;
    const {
      data: { subscription },
    } = supabase!.auth.onAuthStateChange((event, next) => {
      if (priorId && priorId !== next?.user.id) {
        void cache.cancelQueries();
        cache.clear();
      }
      priorId = next?.user.id;
      if (event === 'PASSWORD_RECOVERY') {
        sessionStorage.setItem('recovery', 'true');
        setRecovery(true);
      }
      if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem('recovery');
        setRecovery(false);
      }
      setSession(next);
    });
    return () => subscription.unsubscribe();
  }, [cache]);
  const team = useQuery({
    queryKey: ['team', session?.user.id],
    queryFn: ({ signal }) => teamRequest(session!, '', undefined, signal),
    enabled: !!session && !recovery,
    retry: false,
  });
  async function signOut() {
    try {
      const { error } = await supabase!.auth.signOut();
      if (error) throw error;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Sign-out failed.');
    }
  }
  if (session === undefined)
    return <p className="loading">Restoring session…</p>;
  if (error)
    return (
      <main className="loading">
        <p role="alert">{error}</p>
        <button onClick={() => setError('')}>Back</button>
      </main>
    );
  if (
    callbackError &&
    ['/auth/callback', '/reset-password'].includes(location.pathname)
  )
    return (
      <AuthLayout>
        <h1>
          {initialParams.get('error_code') === 'otp_expired'
            ? 'Link expired'
            : 'Sign-in cancelled'}
        </h1>
        <p className="subtitle">{callbackError}</p>
        <Link className="primary" to="/sign-in">
          Back to sign in
        </Link>
      </AuthLayout>
    );
  if (recovery && session)
    return location.pathname === '/reset-password' ? (
      <AuthPage
        key="reset"
        mode="reset-password"
        finishRecovery={() => {
          sessionStorage.removeItem('recovery');
          setRecovery(false);
        }}
      />
    ) : (
      <Navigate to="/reset-password" replace />
    );
  if (!session) {
    const email =
      typeof location.state?.email === 'string' ? location.state.email : '';
    return (
      <Routes>
        {(['sign-in', 'sign-up', 'forgot-password'] as const).map(mode => (
          <Route
            key={mode}
            path={`/${mode}`}
            element={<AuthPage key={mode} mode={mode} />}
          />
        ))}
        <Route
          path="/verify-email"
          element={
            email ? (
              <EmailPage key="verify" email={email} recovery={false} />
            ) : (
              <Navigate to="/sign-in" replace />
            )
          }
        />
        <Route
          path="/reset-email-sent"
          element={
            email ? (
              <EmailPage key="sent" email={email} recovery />
            ) : (
              <Navigate to="/forgot-password" replace />
            )
          }
        />
        <Route
          path="/reset-password"
          element={
            <AuthLayout>
              <h1>Link expired</h1>
              <Link to="/forgot-password">Request new link</Link>
            </AuthLayout>
          }
        />
        <Route path="*" element={<Navigate to="/sign-in" replace />} />
      </Routes>
    );
  }
  if (team.isPending) return <p className="loading">Loading your team…</p>;
  if (team.isError)
    return (
      <main className="loading">
        <h1>Unable to load your team</h1>
        <p role="alert">{team.error.message}</p>
        <button onClick={() => void team.refetch()}>Retry</button>
        <button onClick={() => void signOut()}>Sign out</button>
      </main>
    );
  if (!team.data.team)
    return location.pathname === '/onboarding' ? (
      <Onboarding
        key={session.user.id}
        session={session}
        membership={team.data}
        complete={data => cache.setQueryData(['team', session.user.id], data)}
        signOut={() => void signOut()}
      />
    ) : (
      <Navigate to="/onboarding" replace />
    );
  return location.pathname === '/products' ? (
    <Workspace
      team={team.data.team}
      session={session}
      name={team.data.displayName!}
      signOut={() => void signOut()}
    />
  ) : (
    <Navigate to="/products" replace />
  );
}

export function App() {
  if (!supabase)
    return (
      <main className="loading">
        <h1>Missing Supabase configuration</h1>
        <p>
          Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and restart
          Vite.
        </p>
      </main>
    );
  return (
    <QueryClientProvider client={queries}>
      <BrowserRouter>
        <SessionRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
