import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowRight } from 'lucide-react';
import { teamRequest } from './api';
import type { Membership } from './api';

export function Onboarding({
  session,
  membership,
  complete,
  signOut,
}: {
  session: Session;
  membership: Membership;
  complete: (data: Membership) => void;
  signOut: () => void;
}) {
  const googleName =
    session.user.app_metadata.provider === 'google'
      ? (session.user.user_metadata.full_name ??
        session.user.user_metadata.name)
      : '';
  const [name, setName] = useState(
    membership.displayName ??
      (typeof googleName === 'string' && [...googleName.trim()].length <= 50
        ? googleName.trim()
        : ''),
  );
  const [creating, setCreating] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (request.current) return;
    setError('');
    if (
      ![name, ...(creating ? [teamName] : [])].every(
        value =>
          [...value.trim()].length >= 1 && [...value.trim()].length <= 50,
      )
    ) {
      setError('Enter a name of 1–50 characters.');
      return;
    }
    if (!creating && !/^[A-Z0-9]{6}$/.test(code)) {
      setError('Enter a six-character invite code.');
      return;
    }
    setPending(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await teamRequest(
        session,
        creating ? '/create' : '/join',
        creating
          ? { displayName: name, teamName }
          : { displayName: name, inviteCode: code },
        controller.signal,
      );
      if (!controller.signal.aborted) complete(result);
    } catch (error) {
      if (controller.signal.aborted) return;
      setError(
        error instanceof Error ? error.message : 'Unable to assign team.',
      );
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  function switchMode() {
    setCreating(!creating);
    setError('');
  }
  return (
    <main className="onboarding">
      <header>
        <b className="wordmark">TeamProducts</b>
        <button onClick={signOut}>Sign out</button>
      </header>
      <section className="form-panel">
        <h1>{creating ? 'Create your team' : 'Join your team'}</h1>
        <p className="subtitle">
          {creating
            ? 'Give your team a name to get started.'
            : 'Enter your invite code to join an existing team.'}
        </p>
        <form onSubmit={submit}>
          <Label>
            Display name
            <Input
              required
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </Label>
          {creating ? (
            <Label>
              Team name
              <Input
                required
                value={teamName}
                onChange={e => setTeamName(e.target.value)}
              />
            </Label>
          ) : (
            <Label>
              Invite code
              <span className={`code-field ${error ? 'invalid' : ''}`}>
                <Input
                  aria-label="Invite code"
                  value={code}
                  onChange={e =>
                    setCode(
                      e.target.value
                        .trim()
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 6),
                    )
                  }
                  autoComplete="off"
                />
                <span aria-hidden="true" className="code-slots">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className={code.length === i ? 'active' : ''}>
                      {code[i] || ' '}
                    </span>
                  ))}
                </span>
                <button
                  aria-label="Join team"
                  disabled={pending || code.length !== 6}
                >
                  <ArrowRight size={20} />
                </button>
              </span>
            </Label>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {creating && (
            <button className="primary" disabled={pending}>
              {pending ? 'Creating…' : 'Create team'}
            </button>
          )}
          {pending && !creating && <p role="status">Checking code…</p>}
        </form>
        {!creating && <div className="divider">or</div>}
        <button
          type="button"
          disabled={pending}
          className={creating ? 'link-row' : 'primary'}
          onClick={switchMode}
        >
          {creating ? 'Join an existing team' : 'Create a team'}
        </button>
      </section>
    </main>
  );
}
