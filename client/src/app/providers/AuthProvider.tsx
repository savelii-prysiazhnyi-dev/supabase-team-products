import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '@/features/auth/hooks/useAuth';
import { getAuth } from '@/lib/supabase';
import { QueryProvider } from './QueryProvider';

const recoveryKey = 'recovery-user';
const returnKey = 'return-route';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>();
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [returnRoute, setReturnRoute] = useState<{
    userId: string;
    path: string;
  }>();
  const previousUser = useRef<string | undefined>(undefined);
  const pendingDrafts = useRef(false);
  const intentionalSignOut = useRef(false);
  const setPendingDrafts = useCallback((pending: boolean) => {
    pendingDrafts.current = pending;
  }, []);
  function finishRecovery() {
    sessionStorage.removeItem(recoveryKey);
    setRecovery(false);
  }
  useEffect(() => {
    const {
      data: { subscription },
    } = getAuth().onAuthStateChange((event, next) => {
      const prior = previousUser.current;
      if (prior && prior !== next?.user.id) {
        if (window.location.pathname === '/products') {
          const route = {
            userId: prior,
            path: '/products' + window.location.search,
          };
          sessionStorage.setItem(returnKey, JSON.stringify(route));
          setReturnRoute(route);
        }
        if (pendingDrafts.current && !intentionalSignOut.current)
          setError(
            'Your session ended. Unsaved changes may have been lost. Sign in again to continue.',
          );
        pendingDrafts.current = false;
      }
      if (next && prior !== next.user.id) {
        const stored = sessionStorage.getItem(returnKey);
        sessionStorage.removeItem(returnKey);
        if (stored) {
          try {
            const route = JSON.parse(stored) as {
              userId?: unknown;
              path?: unknown;
            };
            if (
              route.userId === next.user.id &&
              typeof route.path === 'string' &&
              (route.path === '/products' ||
                route.path.startsWith('/products?'))
            ) {
              setReturnRoute({ userId: next.user.id, path: route.path });
            }
          } catch {
            /* Ignore invalid local navigation state. */
          }
        }
      }
      previousUser.current = next?.user.id;
      if (event === 'PASSWORD_RECOVERY' && next)
        sessionStorage.setItem(recoveryKey, next.user.id);
      if (event === 'SIGNED_OUT') sessionStorage.removeItem(recoveryKey);
      setRecovery(
        !!next && next.user.id === sessionStorage.getItem(recoveryKey),
      );
      setSession(next);
    });
    return () => subscription.unsubscribe();
  }, []);
  async function signOut() {
    intentionalSignOut.current = true;
    try {
      const { error } = await getAuth().signOut();
      if (error) throw error;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Sign-out failed.');
    } finally {
      intentionalSignOut.current = false;
    }
  }
  if (session === undefined)
    return <p className="loading">Restoring session…</p>;
  return (
    <AuthContext.Provider
      value={{
        session,
        signOut,
        recovery,
        finishRecovery,
        setPendingDrafts,
        returnTo:
          session?.user.id === returnRoute?.userId
            ? (returnRoute?.path ?? '/')
            : '/',
      }}
    >
      {error && (
        <div role="alert">
          {error} <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      <QueryProvider key={session?.user.id ?? 'guest'}>
        {children}
      </QueryProvider>
    </AuthContext.Provider>
  );
}
