import { expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { ApiError, request } from '@/lib/api';
import { productApi } from './productApi';
import { draftSchema } from '../schemas/product';
import type { CreateAttempt } from '../types/product';

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  request: vi.fn(),
}));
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

it('reconciles an uncertain create before uploading a changed image', async () => {
  const id = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const owner = { ...session, user: { id: userId } } as Session;
  const original = new File(['old'], 'old.png', { type: 'image/png' });
  const replacement = new File(['new'], 'new.png', { type: 'image/png' });
  const createAttempt: { current?: CreateAttempt } = {};
  const draft = { id, title: 'Camera', description: 'Wireless', createAttempt };
  const saved = {
    id,
    created_by: userId,
    title: draft.title,
    description: draft.description,
    imageId: 'old.png',
    hasImage: true,
  };
  vi.mocked(request).mockReset();
  upload.mockClear();
  vi.mocked(request)
    .mockResolvedValueOnce({ path: 'team/product/old.png' })
    .mockRejectedValueOnce(new ApiError('Lost response', 'REQUEST_FAILED'))
    .mockResolvedValueOnce(saved);
  await expect(
    productApi.save(owner, { ...draft, image: original }),
  ).rejects.toThrow('Lost response');
  expect(createAttempt.current).toEqual({
    image: original,
    imageId: 'old.png',
  });
  const result = await productApi.save(owner, { ...draft, image: replacement });
  expect(result).toMatchObject({ imageId: 'old.png', replayed: true });
  expect(createAttempt.current?.image).toBe(original);
  expect(upload).toHaveBeenCalledTimes(1);
});
