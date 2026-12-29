import { act, cleanup, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useCatalogFilters } from './useCatalogFilters';

const query = vi.hoisted(() => ({
  data: { items: [], total: 200 },
  isSuccess: true,
  isPlaceholderData: false,
}));
vi.mock('./useProducts', () => ({ useProducts: () => query }));

afterEach(() => {
  cleanup();
  query.data.total = 200;
  query.isPlaceholderData = false;
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter
      initialEntries={['/products?page=3&pageSize=10&sort=oldest&q=desk']}
    >
      {children}
    </MemoryRouter>
  );
}

it('updates filters and pagination in the URL and resets filters with the page size retained', () => {
  const { result } = renderHook(useCatalogFilters, { wrapper });
  expect(result.current.filters).toMatchObject({
    page: 3,
    pageSize: 10,
    sort: 'oldest',
    q: 'desk',
  });
  act(() => result.current.change({ q: 'chair' }));
  expect(result.current.filters).toMatchObject({
    page: 1,
    pageSize: 10,
    q: 'chair',
  });
  act(() => result.current.navigate(2, 20));
  expect(result.current.filters).toMatchObject({
    page: 2,
    pageSize: 20,
    q: 'chair',
  });
  act(() => result.current.reset());
  expect(result.current.filters).toMatchObject({
    page: 1,
    pageSize: 20,
    sort: 'newest',
    q: undefined,
  });
  expect(result.current.filtered).toBe(false);
  expect(result.current.tableKey).toBe('pageSize=20');
});

it('corrects an out-of-range page only after real query data arrives', () => {
  query.data.total = 11;
  query.isPlaceholderData = true;
  const { result, rerender } = renderHook(useCatalogFilters, { wrapper });
  expect(result.current.filters.page).toBe(3);
  query.isPlaceholderData = false;
  rerender();
  expect(result.current.filters.page).toBe(2);
});
