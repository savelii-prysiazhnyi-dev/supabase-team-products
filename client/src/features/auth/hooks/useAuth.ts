import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';

export const AuthContext = createContext<{
  session: Session | null;
  recovery: boolean;
  returnTo: string;
  setPendingDrafts: (pending: boolean) => void;
  finishRecovery: () => void;
  signOut: () => Promise<void>;
} | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('Missing AuthProvider');
  return auth;
}
export function useSession() {
  const { session } = useAuth();
  if (!session) throw new Error('This route requires a session');
  return session;
}
