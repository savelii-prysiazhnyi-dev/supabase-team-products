import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiStatus } from './ApiStatus';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('reports missing configuration without sending a request', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  render(<ApiStatus />);
  expect(screen.getByRole('status').textContent).toBe('Setup required');
  expect(request).not.toHaveBeenCalled();
});

it('rejects an unexpected response and retries the gateway URL', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(Response.json({ status: 'ok' }));
  vi.stubGlobal('fetch', request);
  render(<ApiStatus projectUrl="http://127.0.0.1:54321/" />);
  await screen.findByText('Unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('Connected');
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledWith(
    'http://127.0.0.1:54321/functions/v1/api/health',
    expect.any(Object),
  );
});
