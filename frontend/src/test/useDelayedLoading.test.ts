import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

describe('useDelayedLoading', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not show loading indicator for fast loads under the threshold', () => {
    vi.useFakeTimers();

    const { result, rerender } = renderHook(
      ({ loading }) => useDelayedLoading(loading, 150),
      { initialProps: { loading: true } },
    );

    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe(false);

    rerender({ loading: false });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe(false);
  });

  it('shows loading indicator after threshold and hides immediately when finished', () => {
    vi.useFakeTimers();

    const { result, rerender } = renderHook(
      ({ loading }) => useDelayedLoading(loading, 150),
      { initialProps: { loading: true } },
    );

    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(result.current).toBe(true);

    rerender({ loading: false });
    expect(result.current).toBe(false);
  });
});
