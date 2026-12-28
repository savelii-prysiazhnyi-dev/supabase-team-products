import {
  DraftGuard,
  useDraftGuard,
} from '@/features/products/hooks/useDraftGuard';
import { Outlet, useOutletContext } from 'react-router';
import { Users } from 'lucide-react';
import { useSession, useAuth } from '@/features/auth/hooks/useAuth';
import { useRoster } from '@/features/team/hooks/useRoster';
import { AccountMenu } from '@/features/team/components/AccountMenu';
import { InviteCodeButton } from '@/features/team/components/InviteCodeButton';
import { MembersSidebar } from '@/features/team/components/MembersSidebar';
import type { Membership } from '@/features/team/schemas/team';
import { Button } from '@/components/ui/Button';

export function WorkspaceLayout() {
  const { team, displayName } = useOutletContext<Membership>();
  const roster = useRoster(useSession().user.id);
  const { signOut } = useAuth();
  const guard = useDraftGuard(signOut);
  if (!team) return null;
  return (
    <main className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-4 border-b border-line md:flex-nowrap md:gap-x-6">
        <b className="wordmark px-4 md:px-8">TeamProducts</b>
        <div className="order-last flex min-w-0 basis-full items-center gap-5 border-t border-line px-4 py-3 md:order-none md:h-16 md:flex-1 md:border-t-0 md:border-l md:px-6">
          <span className="truncate">{team.name}</span>
          <InviteCodeButton code={team.invite_code} />
        </div>
        <AccountMenu name={displayName} onSignOut={guard.signOut} />
        <Button
          variant="icon"
          className="size-14 rounded-none border-l border-line md:size-16"
          aria-label="Toggle members"
          aria-expanded={roster.open}
          onClick={roster.toggle}
        >
          <Users size={20} />
        </Button>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <DraftGuard.Provider value={guard.track}>
          <Outlet context={team} />
          {guard.dialog}
        </DraftGuard.Provider>
        {roster.open && <MembersSidebar team={team} />}
      </div>
    </main>
  );
}
