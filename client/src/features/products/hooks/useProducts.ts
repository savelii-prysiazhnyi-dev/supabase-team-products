import { ApiError } from '@/lib/api';
import type { CatalogParams } from '../types/catalog';
import { useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/hooks/useAuth';
import type { Team } from '@/features/team/types/team';
import { productApi } from '../api/productApi';
import type { Product } from '../schemas/product';
import type { SaveDraft, Transition } from '../types/product';

function useScope() {
  const session = useSession();
  const team = useOutletContext<Team>();
  return { session, key: ['products', session.user.id, team.id] };
}
export function useProducts(filters: CatalogParams) {
  const { session, key } = useScope();
  return useQuery({
    queryKey: [...key, 'list', filters],
    queryFn: ({ signal }) => productApi.list(session, filters, signal),
    placeholderData: (data, previous) => {
      const prior = previous?.queryKey[4] as CatalogParams | undefined;
      return previous?.queryKey[1] === key[1] &&
        previous?.queryKey[2] === key[2] &&
        prior?.page === filters.page &&
        prior.pageSize === filters.pageSize
        ? data
        : undefined;
    },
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
  return useProductMutation(productApi.save);
}
export function useTransitionProduct() {
  return useProductMutation(productApi.transition);
}
function useProductMutation<T extends SaveDraft | Transition>(
  write: (
    session: ReturnType<typeof useSession>,
    input: T,
    signal: AbortSignal,
  ) => Promise<Product>,
) {
  const { session, key } = useScope();
  const cache = useQueryClient();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  return useMutation({
    mutationFn: (input: T) => {
      active.current = new AbortController();
      return write(session, input, active.current.signal);
    },
    onError: async error => {
      if (error instanceof ApiError && error.status === 409)
        await cache.invalidateQueries({ queryKey: [...key, 'list'] });
    },
    onSuccess: async (product: Product) => {
      await cache.cancelQueries({ queryKey: key });
      if (active.current?.signal.aborted) return;
      cache.setQueryData([...key, 'detail', product.id], product);
      await cache.invalidateQueries({ queryKey: [...key, 'list'] });
    },
  });
}
