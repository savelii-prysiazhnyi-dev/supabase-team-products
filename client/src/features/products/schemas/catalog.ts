import { z } from 'zod';

export const statuses = ['draft', 'active', 'deleted'] as const;
export const defaultStatus = 'draft,active';
export function catalogParams(params: URLSearchParams) {
  const page = Number(params.get('page'));
  const size = Number(params.get('pageSize'));
  const selected = statuses.filter(value =>
    params.get('status')?.split(',').includes(value),
  );
  const date = (name: string) => z.iso.date().safeParse(params.get(name)).data;
  const from = date('from');
  const to = date('to');
  return {
    page: Number.isInteger(page) && page >= 1 && page <= 1000000 ? page : 1,
    pageSize: [10, 20, 50].includes(size) ? size : 20,
    status: selected.join(',') || defaultStatus,
    sort: params.get('sort') === 'oldest' ? 'oldest' : 'newest',
    q: params.get('q')?.trim().slice(0, 200) || undefined,
    creator: z.uuid().safeParse(params.get('creator')).data,
    from,
    to: from && to && to < from ? undefined : to,
  };
}
export type CatalogParams = ReturnType<typeof catalogParams>;
export type ChangeCatalog = (changes: Partial<CatalogParams>) => void;

export function apiParams({ from, to, ...rest }: CatalogParams) {
  const end = to ? new Date(to + 'T00:00:00') : undefined;
  // Advance the calendar day locally, including on 23- and 25-hour days.
  if (end) end.setDate(end.getDate() + 1);
  return {
    ...rest,
    from: from ? new Date(from + 'T00:00:00').toISOString() : undefined,
    before: end?.toISOString(),
  };
}
