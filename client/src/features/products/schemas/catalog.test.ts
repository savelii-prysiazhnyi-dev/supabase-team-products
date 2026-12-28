import { expect, it } from 'vitest';
import { catalogParams, apiParams } from './catalog';

it('normalizes invalid bookmarks and status selections', () => {
  const params = catalogParams(
    new URLSearchParams(
      'page=-1&pageSize=15&status=deleted,draft,draft&creator=null&from=2026-02-30',
    ),
  );
  expect(params).toMatchObject({
    page: 1,
    pageSize: 20,
    status: 'draft,deleted',
    creator: undefined,
    from: undefined,
  });
});
it('uses local midnight through the start of the following day', () => {
  const params = apiParams(
    catalogParams(new URLSearchParams('from=2026-03-29&to=2026-03-29')),
  );
  expect(params.from).toBe(new Date(2026, 2, 29).toISOString());
  expect(params.before).toBe(new Date(2026, 2, 30).toISOString());
});
