import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';

vi.mock('@/lib/supabase', () => ({ supabase: null }));
afterEach(cleanup);
it('explains missing public configuration before starting auth', () => {
  render(<App />);
  expect(screen.getByRole('heading').textContent).toBe(
    'Missing Supabase configuration',
  );
});
