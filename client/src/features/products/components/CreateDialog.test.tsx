import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CreateDialog } from './CreateDialog';

const save = vi.hoisted(() => ({ reset: vi.fn(), mutateAsync: vi.fn() }));
vi.mock('../hooks/useProducts', () => ({
  useSaveDraft: () => save,
  useLatestProduct: () => vi.fn(),
}));
vi.mock('@/lib/supabase', () => ({ supabase: null }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('preserves a new draft when Escape immediately follows typing', () => {
  const onClose = vi.fn();
  render(<CreateDialog onClose={onClose} onSaved={vi.fn()} />);
  const title = screen.getByRole('textbox', { name: 'Title' });

  // Escape can arrive before the parent has rendered the form's dirty state.
  act(() => {
    fireEvent.change(title, { target: { value: 'Keep this' } });
    fireEvent.keyDown(title, { key: 'Escape', code: 'Escape' });
  });

  expect(onClose).not.toHaveBeenCalled();
  expect(
    screen.getByRole('alertdialog', { name: 'Discard changes?' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(
    (screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value,
  ).toBe('Keep this');
});

it('closes a clean new draft without discard confirmation', () => {
  const onClose = vi.fn();
  render(<CreateDialog onClose={onClose} onSaved={vi.fn()} />);
  fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('ignores immediate dismissal and duplicate submission while saving', async () => {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  save.mutateAsync.mockResolvedValue({ replayed: false });
  render(<CreateDialog onClose={onClose} onSaved={onSaved} />);
  const title = screen.getByRole('textbox', { name: 'Title' });
  fireEvent.change(title, { target: { value: 'Camera' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
    target: { value: 'Description' },
  });
  const form = title.closest('form')!;

  await act(async () => {
    fireEvent.submit(form);
    fireEvent.submit(form);
    fireEvent.keyDown(title, { key: 'Escape', code: 'Escape' });
  });

  expect(onClose).not.toHaveBeenCalled();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(save.mutateAsync).toHaveBeenCalledOnce();
  expect(onSaved).toHaveBeenCalledOnce();
});
