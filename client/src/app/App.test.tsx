import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';

vi.mock('@/lib/supabase', () => ({ supabase: null }));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});
it('explains missing public configuration before starting auth', () => {
  vi.stubEnv('DEV', true);
  render(<App />);
  expect(screen.getByRole('heading').textContent).toBe(
    'Missing Supabase configuration',
  );
});

it('shows a user-facing error when production configuration is missing', () => {
  vi.stubEnv('DEV', false);
  render(<App />);
  expect(screen.getByRole('heading').textContent).toBe(
    'TeamProducts is unavailable',
  );
  expect(screen.queryByText(/VITE_SUPABASE_URL/)).toBeNull();
});
