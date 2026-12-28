import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { membershipKey } from './useMembership';
import { supabase } from '@/lib/supabase';
import type { Team } from '../schemas/team';

type Snapshot = { teamId: string; userId: string; ids: Set<string> };

export function useTeamPresence(team: Team | null, userId: string) {
  const teamId = team?.id;
  const cache = useQueryClient();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const removal = useRef<Promise<unknown>>(Promise.resolve());
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const client = supabase;
    if (!teamId || !client) return;
    let stopped = false;
    let timer: number | undefined;
    let tracked = false;
    setSnapshot(undefined);
    let channel: RealtimeChannel | undefined;
    const scope = { teamId, userId };
    function reconnect() {
      if (stopped) return;
      tracked = false;
      setSnapshot(undefined);
      timer ??= window.setTimeout(() => retry(n => n + 1), 5000);
    }
    function sync() {
      if (stopped || !tracked || !channel) return;
      const ids = new Set<string>();
      for (const connections of Object.values(
        channel.presenceState<{ profileId: unknown }>(),
      )) {
        for (const entry of connections)
          if (typeof entry.profileId === 'string') ids.add(entry.profileId);
      }
      if (ids.has(userId)) setSnapshot({ ...scope, ids });
    }
    async function track(active: RealtimeChannel) {
      try {
        if ((await active.track({ profileId: userId })) !== 'ok')
          return reconnect();
        if (stopped) return;
        window.clearTimeout(timer);
        timer = undefined;
        tracked = true;
        sync();
      } catch {
        reconnect();
      }
    }
    // Supabase reuses a channel for the same topic until removal finishes.
    void removal.current
      .then(() => {
        if (stopped || !navigator.onLine) return;
        channel = client.channel('team:' + teamId, {
          config: { private: true, presence: { enabled: true } },
        });
        const active = channel;
        active.on('presence', { event: 'sync' }, sync).subscribe(status => {
          if (stopped) return;
          if (status === 'SUBSCRIBED') void track(active);
          else reconnect();
        });
      })
      .catch(reconnect);
    const online = () => retry(n => n + 1);
    window.addEventListener('offline', reconnect);
    window.addEventListener('online', online);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener('offline', reconnect);
      window.removeEventListener('online', online);
      if (channel)
        removal.current = client.removeChannel(channel).catch(() => {
          /* The transport may already be closed. */
        });
    };
  }, [teamId, userId, attempt]);

  const ids =
    snapshot && snapshot.teamId === teamId && snapshot.userId === userId
      ? snapshot.ids
      : undefined;
  const known = new Set(team?.members.map(member => member.id));
  const unknown =
    ids &&
    Array.from(ids)
      .filter(id => !known.has(id))
      .sort()
      .join(',');
  useEffect(() => {
    if (unknown)
      void cache.invalidateQueries({ queryKey: membershipKey(userId) });
  }, [cache, unknown, userId]);
  return ids && new Set([...ids].filter(id => known.has(id)));
}
