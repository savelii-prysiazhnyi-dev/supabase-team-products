import { Navigate, Outlet, useMatch } from 'react-router';
import { useAuth, useSession } from '@/features/auth/hooks/useAuth';
import { useMembership } from '@/features/team/hooks/useMembership';

export function TeamGuard() {
  const session = useSession();
  const { signOut } = useAuth();
  const onboarding = useMatch('/onboarding');
  const team = useMembership(session);
  if (team.isPending) return <p className="loading">Loading your team…</p>;
  if (team.isError)
    return (
      <main className="loading">
        <h1>Unable to load your team</h1>
        <p role="alert">{team.error.message}</p>
        <button onClick={() => void team.refetch()}>Retry</button>
        <button onClick={signOut}>Sign out</button>
      </main>
    );
  if (!team.data.team && !onboarding)
    return <Navigate to="/onboarding" replace />;
  if (team.data.team && onboarding) return <Navigate to="/products" replace />;
  return <Outlet context={team.data} />;
}
