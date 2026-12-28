import { useState } from 'react';
import { Copy, Crown, Users, ChevronDown } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import type { Membership } from './api';

export function Workspace({
  team,
  session,
  name,
  signOut,
}: {
  team: NonNullable<Membership['team']>;
  session: Session;
  name: string;
  signOut: () => void;
}) {
  const [open, setOpen] = useState(() =>
    localStorage.getItem('roster-open') === null
      ? window.innerWidth >= 1024
      : localStorage.getItem('roster-open') === 'true',
  );
  const [copied, setCopied] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(team.invite_code);
      setCopied('Copied!');
    } catch {
      setCopied('Could not copy code');
    }
  }
  return (
    <main className="workspace">
      <header>
        <b className="wordmark">TeamProducts</b>
        <div className="team-info">
          <span>{team.name}</span>
          <button
            onClick={copy}
            className="invite"
            aria-label="Copy invite code"
          >
            {team.invite_code}
            <Copy size={16} />
          </button>
          <span role="status">{copied}</span>
        </div>
        <details className="account">
          <summary>
            <span className="avatar">{name.slice(0, 2).toUpperCase()}</span>
            {name}
            <ChevronDown size={14} />
          </summary>
          <div className="account-menu">
            <b>{name}</b>
            <p>{session.user.email}</p>
            <button onClick={signOut}>Sign out</button>
          </div>
        </details>
        <button
          aria-label="Toggle members"
          aria-expanded={open}
          onClick={() => {
            localStorage.setItem('roster-open', String(!open));
            setOpen(!open);
          }}
        >
          <Users size={20} />
        </button>
      </header>
      <div className="workspace-body">
        <section className="catalog">
          <h1>Products</h1>
          <div className="empty-products">
            <h2>No products yet</h2>
          </div>
        </section>
        {open && (
          <aside>
            <h2>Members</h2>
            {team.members.map(member => (
              <div className="member" key={member.id}>
                <span className="avatar">
                  {member.display_name.slice(0, 2).toUpperCase()}
                </span>
                <span>
                  {member.display_name}
                  {member.id === session.user.id ? ' (You)' : ''}
                </span>
                {member.id === team.created_by && (
                  <span title="Team creator">
                    <Crown size={16} />
                  </span>
                )}
              </div>
            ))}
          </aside>
        )}
      </div>
    </main>
  );
}
