import { useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/hooks/useAuth';
import type { Team } from '@/features/team/schemas/team';
import { productApi } from '../api/productApi';
import type { Product, SaveDraft } from '../schemas/product';

function useScope() {
  const session = useSession();
  const team = useOutletContext<Team>();
  return { session, key: ['products', session.user.id, team.id] };
}
export function useProducts(page: number, pageSize: number) {
  const { session, key } = useScope();
  return useQuery({
    queryKey: [...key, 'list', page, pageSize],
    queryFn: ({ signal }) => productApi.list(session, page, pageSize, signal),
    retry: false,
  });
}
export function useLatestProduct() {
  const { session, key } = useScope();
  const cache = useQueryClient();
  return (id: string) =>
    cache.fetchQuery({
      queryKey: [...key, 'detail', id],
      queryFn: ({ signal }) => productApi.get(session, id, signal),
      staleTime: 0,
      retry: false,
    });
}
export function useSaveDraft() {
  const { session, key } = useScope();
  const cache = useQueryClient();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  return useMutation({
    mutationFn: (input: SaveDraft) => {
      active.current = new AbortController();
      return productApi.save(session, input, active.current.signal);
    },
    onSuccess: async (product: Product) => {
      await cache.cancelQueries({ queryKey: key });
      if (active.current?.signal.aborted) return;
      cache.setQueryData([...key, 'detail', product.id], product);
      await cache.invalidateQueries({ queryKey: [...key, 'list'] });
    },
  });
}
