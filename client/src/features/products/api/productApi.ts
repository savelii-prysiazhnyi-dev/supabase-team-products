import type { Session } from '@supabase/supabase-js';
import { request } from '@/lib/api';
import { pageSchema, productSchema, type SaveDraft } from '../schemas/product';

export const productApi = {
  list: (
    session: Session,
    page: number,
    pageSize: number,
    signal: AbortSignal,
  ) =>
    request(session, '/products', pageSchema, {
      params: { page, pageSize },
      signal,
    }),
  get: (session: Session, id: string, signal?: AbortSignal) =>
    request(session, '/products/' + id, productSchema, { signal }),
  save(session: Session, input: SaveDraft, signal?: AbortSignal) {
    const body = new FormData();
    body.set('title', input.title);
    body.set('description', input.description);
    if (input.image) body.set('image', input.image);
    if (input.expectedVersion !== undefined) {
      body.set('expectedVersion', String(input.expectedVersion));
      if (input.image === null) body.set('removeImage', 'true');
      return request(session, '/products/' + input.id, productSchema, {
        body,
        method: 'PATCH',
        signal,
      });
    }
    body.set('id', input.id);
    return request(session, '/products', productSchema, {
      body,
      method: 'POST',
      signal,
    });
  },
};
