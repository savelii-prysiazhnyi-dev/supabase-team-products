import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { catalogParams, defaultStatus } from '../schemas/catalog';
import type { ChangeCatalog } from '../types/catalog';
import { useProducts } from './useProducts';

export function useCatalogFilters() {
  const [params, setParams] = useSearchParams();
  const filters = catalogParams(params);
  const { page, pageSize } = filters;
  const filtered = !!(
    filters.q ||
    filters.creator ||
    filters.from ||
    filters.to ||
    filters.status !== defaultStatus
  );
  const change = useCallback<ChangeCatalog>(
    changes => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries({ page: 1, ...changes })) {
        if (value === undefined) next.delete(key);
        else next.set(key, String(value));
      }
      setParams(next);
    },
    [params, setParams],
  );
  const reset = () => setParams({ pageSize: String(pageSize) });
  const products = useProducts(filters);
  const total = products.data?.total ?? 0;
  function navigate(number: number, limit = pageSize) {
    change({ page: number, pageSize: limit });
  }
  const last = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (products.isSuccess && !products.isPlaceholderData && page > last)
      change({ page: last });
  }, [products.isSuccess, products.isPlaceholderData, page, last, change]);
  return {
    filters,
    filtered,
    change,
    reset,
    navigate,
    products,
    tableKey: params.toString(),
  };
}
