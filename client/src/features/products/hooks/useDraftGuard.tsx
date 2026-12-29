import { createContext, useCallback, useEffect, useState } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { DiscardDialog } from '../components/DiscardDialog';

type State = 'dirty' | 'saving';
export const DraftGuard = createContext<(id: string, state?: State) => void>(
  () => {},
);
export function useDraftGuard(signOut: () => Promise<void>) {
  const [drafts, setDrafts] = useState<Record<string, State>>({});
  const [leaving, setLeaving] = useState(false);
  const track = useCallback(
    (id: string, state?: State) =>
      setDrafts(old => {
        if (old[id] === state) return old;
        const next = { ...old };
        if (state) next[id] = state;
        else delete next[id];
        return next;
      }),
    [],
  );
  const dirty = Object.keys(drafts).length > 0;
  const saving = Object.values(drafts).includes('saving');
  const { setPendingDrafts } = useAuth();
  useEffect(() => {
    setPendingDrafts(dirty);
    return () => setPendingDrafts(false);
  }, [dirty, setPendingDrafts]);
  const blocker = useBlocker(dirty);
  useBeforeUnload(
    useCallback(
      event => {
        if (dirty) event.preventDefault();
      },
      [dirty],
    ),
  );
  useEffect(() => {
    if (saving && blocker.state === 'blocked') blocker.reset();
  }, [blocker, saving]);
  return {
    track,
    signOut: () => {
      if (saving) return;
      if (dirty) setLeaving(true);
      else void signOut();
    },
    dialog:
      !saving && (leaving || blocker.state === 'blocked') ? (
        <DiscardDialog
          keep={() => {
            setLeaving(false);
            blocker.reset?.();
          }}
          discard={() => {
            setLeaving(false);
            if (leaving) void signOut();
            else blocker.proceed?.();
          }}
        />
      ) : null,
  };
}
