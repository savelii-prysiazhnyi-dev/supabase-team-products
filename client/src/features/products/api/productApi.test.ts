import { expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { request } from '@/lib/api';
import { productApi } from './productApi';
import { draftSchema } from '../schemas/product';

vi.mock('@/lib/api', () => ({ request: vi.fn() }));
const upload = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('@/lib/supabase', () => ({
  supabase: { storage: { from: () => ({ upload }) } },
}));
const session = { access_token: 'test' } as Session;
it('distinguishes absent, removed and replaced images without sending author or team fields', async () => {
  const draft = {
    id: crypto.randomUUID(),
    title: 'Camera',
    description: 'Wireless',
    expectedVersion: 3,
  };
  const file = new File(['test'], 'sample.png', { type: 'image/png' });
  for (const image of [undefined, null, file]) {
    vi.mocked(request).mockResolvedValue({ path: 'team/product/upload.png' });
    await productApi.save(session, { ...draft, image });
    const options = vi.mocked(request).mock.lastCall?.[3];
    expect(options?.method).toBe('PATCH');
    const form = options?.body as FormData;
    expect(form.get('expectedVersion')).toBe('3');
    expect(form.has('imagePath')).toBe(image === file);
    expect(form.has('image')).toBe(false);
    expect(form.has('removeImage')).toBe(image === null);
    for (const key of ['id', 'team_id', 'created_by', 'version'])
      expect(form.has(key)).toBe(false);
  }
  expect(upload).toHaveBeenCalledExactlyOnceWith(
    'team/product/upload.png',
    file,
    { upsert: false, contentType: 'image/png' },
  );
});
it('trims draft text and counts Unicode code points', () => {
  const title = '😀'.repeat(100);
  expect(draftSchema.parse({ title, description: '  text  ' })).toEqual({
    title,
    description: 'text',
  });
  expect(
    draftSchema.safeParse({ title: title + 'x', description: 'text' }).success,
  ).toBe(false);
  expect(
    draftSchema.safeParse({ title: 'Valid', description: '  ' }).success,
  ).toBe(false);
});
