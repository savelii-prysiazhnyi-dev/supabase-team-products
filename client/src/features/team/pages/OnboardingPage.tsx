import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { useSession, useAuth } from '@/features/auth/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import type { Membership } from '../schemas/team';
import { CreateTeamForm } from '../components/CreateTeamForm';
import { JoinTeamForm } from '../components/JoinTeamForm';

export function OnboardingPage() {
  const session = useSession();
  const { signOut } = useAuth();
  const membership = useOutletContext<Membership>();
  const [creating, setCreating] = useState(false);
  const [displayName, setDisplayName] = useState(() => {
    if (membership.displayName) return membership.displayName;
    const { app_metadata, user_metadata } = session.user;
    if (app_metadata.provider !== 'google') return '';
    for (const name of [user_metadata.full_name, user_metadata.name]) {
      if (
        typeof name === 'string' &&
        name.trim() &&
        [...name.trim()].length <= 50
      )
        return name.trim();
    }
    return '';
  });
  const Form = creating ? CreateTeamForm : JoinTeamForm;
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-20">
      <header className="absolute inset-x-6 md:inset-x-8 top-6 flex justify-between items-center">
        <b className="wordmark">TeamProducts</b>
        <Button variant="plain" onClick={signOut}>
          Sign out
        </Button>
      </header>
      <section className="w-full max-w-[360px]">
        <h1 className="text-center">
          {creating ? 'Create your team' : 'Join your team'}
        </h1>
        <p className="mt-2 mb-9 text-center text-secondary">
          {creating
            ? 'Give your team a name to get started.'
            : 'Enter your invite code to join an existing team.'}
        </p>
        <Form
          displayName={displayName}
          switchMode={name => {
            setDisplayName(name);
            setCreating(!creating);
          }}
        />
      </section>
    </main>
  );
}
