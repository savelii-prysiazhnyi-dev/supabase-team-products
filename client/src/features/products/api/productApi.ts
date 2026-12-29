import { apiParams, type CatalogParams } from '../schemas/catalog';
import type { Session } from '@supabase/supabase-js';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { ApiError, request } from '@/lib/api';
import {
  pageSchema,
  productSchema,
  type SaveDraft,
  type Product,
} from '../schemas/product';

export type Transition = {
  id: string;
  action: 'publish' | 'delete';
  expectedVersion: number;
};
export const productApi = {
  list: (session: Session, filters: CatalogParams, signal: AbortSignal) =>
    request(session, '/products', pageSchema, {
      params: apiParams(filters),
      signal,
    }),
  transition: (session: Session, input: Transition, signal: AbortSignal) =>
    request(
      session,
      '/products/' + input.id + '/' + input.action,
      productSchema,
      { body: { expectedVersion: input.expectedVersion }, signal },
    ),
  get: (session: Session, id: string, signal?: AbortSignal) =>
    request(session, '/products/' + id, productSchema, { signal }),
  async save(
    session: Session,
    input: SaveDraft,
    signal?: AbortSignal,
  ): Promise<Product> {
    // An uncertain create may already have committed. Reconcile before another upload.
    if (input.createAttempt?.current && input.expectedVersion === undefined) {
      try {
        const saved = await productApi.get(session, input.id, signal);
        if (saved.created_by !== session.user.id)
          throw new ApiError('Product already exists.', 'CONFLICT', 409);
        return { ...saved, replayed: true };
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 404) throw error;
      }
    }
    const body = new FormData();
    body.set('title', input.title);
    body.set('description', input.description);
    if (input.image) {
      const file = input.image;
      const extension = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      }[file.type];
      if (!extension || !file.size || file.size > 2 * 1024 * 1024 || !supabase)
        throw new ApiError('Invalid image.', 'INVALID_INPUT', 400, {
          image: ['Choose one JPEG, PNG or WebP up to 2 MiB.'],
        });
      const { path } = await request(
        session,
        '/products/' + input.id + '/uploads',
        z.object({ path: z.string() }),
        { body: { extension }, signal },
      );
      const { error } = await supabase.storage
        .from('product-images')
        .upload(path, file, { upsert: false, contentType: file.type });
      if (error)
        throw new ApiError(
          'Image upload failed. Please try again.',
          'UPLOAD_FAILED',
          undefined,
          { image: ['Image upload failed. Please try again.'] },
        );
      body.set('imagePath', path);
    }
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
    if (input.createAttempt) {
      input.createAttempt.current = {
        image: input.image,
        imageId:
          String(body.get('imagePath') ?? '')
            .split('/')
            .at(-1) || null,
      };
    }
    return request(session, '/products', productSchema, {
      body,
      method: 'POST',
      signal,
    });
  },
};
