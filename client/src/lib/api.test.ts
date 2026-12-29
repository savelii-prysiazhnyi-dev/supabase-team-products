import { afterEach, expect, it, vi } from 'vitest';
import { CanceledError } from 'axios';
import { z } from 'zod';
import { request } from './api';

const send = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('./supabase', () => ({ supabase: { auth } }));
vi.mock('axios', async importOriginal => {
  const axios = await importOriginal<typeof import('axios')>();
  return {
    ...axios,
    default: { ...axios.default, create: () => ({ request: send }) },
  };
});
afterEach(() => vi.resetAllMocks());
const schema = z.object({ team: z.null() });
const session = { access_token: 'test-token' };

it('attaches the current credentials and cancellation signal to each call', async () => {
  const signal = new AbortController().signal;
  send.mockResolvedValue({ data: { team: null } });
  await request(session, '/team', schema, { signal });
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      method: 'GET',
      url: '/team',
      signal,
      headers: { Authorization: 'Bearer test-token' },
    }),
  );
});
it('rejects malformed success responses', async () => {
  send.mockResolvedValue({ data: {} });
  await expect(request(session, '/team', schema)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
});
it('keeps structured gateway errors and preserves cancellation', async () => {
  send.mockRejectedValueOnce({
    isAxiosError: true,
    response: {
      status: 400,
      data: { code: 'INVALID_INVITE_CODE', message: 'Invalid code' },
    },
  });
  await expect(
    request(session, '/team/join', schema, { body: {} }),
  ).rejects.toMatchObject({
    status: 400,
    code: 'INVALID_INVITE_CODE',
    message: 'Invalid code',
  });
  const cancelled = new CanceledError('aborted');
  send.mockRejectedValue(cancelled);
  await expect(request(session, '/team', schema)).rejects.toBe(cancelled);
});

it('sends multipart patches and keeps field validation messages', async () => {
  const fields = { image: ['Choose a valid image.'] };
  send.mockRejectedValueOnce({
    isAxiosError: true,
    response: {
      status: 400,
      data: { code: 'INVALID_INPUT', message: 'Invalid image.', fields },
    },
  });
  const body = new FormData();
  body.set('expectedVersion', '1');
  await expect(
    request(session, '/products/one', schema, { method: 'PATCH', body }),
  ).rejects.toMatchObject({ fields, status: 400 });
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ method: 'PATCH', data: body }),
  );
});

it('refreshes a rejected token once for the same user', async () => {
  const user = { id: 'one' } as NonNullable<
    Parameters<typeof request>[0]['user']
  >;
  const expired = { ...session, user };
  const fresh = { access_token: 'fresh-token', user };
  const denied = { isAxiosError: true, response: { status: 401 } };
  auth.getSession.mockResolvedValue({ data: { session: expired } });
  auth.refreshSession.mockResolvedValue({
    data: { session: fresh },
    error: null,
  });
  send
    .mockRejectedValueOnce(denied)
    .mockResolvedValueOnce({ data: { team: null } });
  await expect(request(expired, '/team', schema)).resolves.toEqual({
    team: null,
  });
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.lastCall?.[0].headers.Authorization).toBe(
    'Bearer fresh-token',
  );
  expect(auth.signOut).not.toHaveBeenCalled();
});
it('does not refresh or sign out a replacement account for an old request', async () => {
  const user = { id: 'one' } as NonNullable<
    Parameters<typeof request>[0]['user']
  >;
  auth.getSession.mockResolvedValue({
    data: { session: { access_token: 'new', user: { id: 'two' } } },
  });
  send.mockRejectedValueOnce({ isAxiosError: true, response: { status: 401 } });
  await expect(
    request({ ...session, user }, '/team', schema),
  ).rejects.toMatchObject({ status: 401 });
  expect(auth.refreshSession).not.toHaveBeenCalled();
  expect(auth.signOut).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledTimes(1);
});
