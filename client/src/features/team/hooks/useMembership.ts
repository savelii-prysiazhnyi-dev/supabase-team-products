import { useEffect, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { teamApi } from '../api/teamApi';
import type { CreateTeam, JoinTeam } from '../schemas/team';

export const membershipKey = (userId: string) =>
  ['membership', userId] as const;

export function useMembership(session: Session) {
  return useQuery({
    queryKey: membershipKey(session.user.id),
    queryFn: ({ signal }) => teamApi.getMembership(session, signal),
    retry: false,
  });
}

export function useAssignTeam(session: Session) {
  const cache = useQueryClient();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  return useMutation({
    mutationFn: async (input: CreateTeam | JoinTeam) => {
      const controller = new AbortController();
      active.current = controller;
      const result =
        'teamName' in input
          ? await teamApi.createTeam(session, input, controller.signal)
          : await teamApi.joinTeam(session, input, controller.signal);
      // A refetch started before assignment may still report a null team.
      const queryKey = membershipKey(session.user.id);
      await cache.cancelQueries({ queryKey });
      if (!controller.signal.aborted) cache.setQueryData(queryKey, result);
    },
  });
}
