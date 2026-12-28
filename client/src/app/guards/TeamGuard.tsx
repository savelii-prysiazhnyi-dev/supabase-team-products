import { Navigate, Outlet, useMatch } from 'react-router';
import { useAuth, useSession } from '@/features/auth/hooks/useAuth';
import { useMembership } from '@/features/team/hooks/useMembership';

export function TeamGuard() {
  const session = useSession();
  const { signOut } = useAuth();
  const onboarding = useMatch('/onboarding');
  const team = useMembership(session);
  if (team.isPending) return <p className="loading">Loading your team…</p>;
  if (team.isLoadingError)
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
  // A failed roster refresh must not unmount editors with unsaved changes.
  return (
    <>
      {team.isRefetchError && (
        <div
          role="alert"
          className="fixed top-2 left-1/2 z-50 -translate-x-1/2 rounded-md border border-line bg-white p-3 shadow-md"
        >
          Unable to refresh your team.{' '}
          <button className="underline" onClick={() => void team.refetch()}>
            Retry
          </button>
        </div>
      )}
      <Outlet context={team.data} />
    </>
  );
}
