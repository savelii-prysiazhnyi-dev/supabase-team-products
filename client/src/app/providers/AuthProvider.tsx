import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '@/features/auth/hooks/useAuth';
import { getAuth } from '@/lib/supabase';
import { QueryProvider } from './QueryProvider';

const recoveryKey = 'recovery-user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>();
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState(false);
  function finishRecovery() {
    sessionStorage.removeItem(recoveryKey);
    setRecovery(false);
  }
  useEffect(() => {
    const {
      data: { subscription },
    } = getAuth().onAuthStateChange((event, next) => {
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
    try {
      const { error } = await getAuth().signOut();
      if (error) throw error;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Sign-out failed.');
    }
  }
  if (session === undefined)
    return <p className="loading">Restoring session…</p>;
  return (
    <AuthContext.Provider
      value={{ session, signOut, recovery, finishRecovery }}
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
