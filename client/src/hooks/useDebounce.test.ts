import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDebounce } from './useDebounce';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('waits for the latest callback and cancels a pending callback on unmount', () => {
  vi.useFakeTimers();
  const first = vi.fn();
  const latest = vi.fn();
  const { rerender, unmount } = renderHook(
    ({ callback }) => useDebounce(callback, 350),
    { initialProps: { callback: first } },
  );

  vi.advanceTimersByTime(300);
  rerender({ callback: latest });
  vi.advanceTimersByTime(349);
  expect(first).not.toHaveBeenCalled();
  expect(latest).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(latest).toHaveBeenCalledTimes(1);

  rerender({ callback: first });
  unmount();
  vi.advanceTimersByTime(350);
  expect(first).not.toHaveBeenCalled();
});

it('cancels pending work when the delay is null', () => {
  vi.useFakeTimers();
  const callback = vi.fn();
  const { rerender } = renderHook<void, { delay: number | null }>(
    ({ delay }) => useDebounce(callback, delay),
    { initialProps: { delay: 350 } },
  );
  rerender({ delay: null });
  vi.advanceTimersByTime(350);
  expect(callback).not.toHaveBeenCalled();
});
