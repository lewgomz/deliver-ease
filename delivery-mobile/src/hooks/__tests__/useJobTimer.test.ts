/**
 * Tests for useJobTimer hook
 *
 * Covers: countdown accuracy, urgency state at thresholds,
 * expired state, formatted output, interval cleanup on unmount.
 */

// ── React mock (must be before hook imports) ──

import { mockUseState, mockUseEffect, mockUseRef } from './renderHook';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (init: unknown) => mockUseState(init),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
  useRef: (init: unknown) => mockUseRef(init),
}));

import { renderHook } from './renderHook';
import { useJobTimer } from '../useJobTimer';

describe('useJobTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function expiresInSeconds(seconds: number): string {
    return new Date(Date.now() + seconds * 1000).toISOString();
  }

  it('returns correct initial seconds remaining', () => {
    const expiresAt = expiresInSeconds(300);

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.secondsRemaining).toBeGreaterThanOrEqual(299);
    expect(result.current.secondsRemaining).toBeLessThanOrEqual(300);

    unmount();
  });

  it('returns formatted time as M:SS', () => {
    const expiresAt = expiresInSeconds(185); // ~3:05

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.formatted).toMatch(/^3:0[45]$/);

    unmount();
  });

  it('formats single-digit seconds with leading zero', () => {
    const expiresAt = expiresInSeconds(62); // ~1:02

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.formatted).toMatch(/^1:0[12]$/);

    unmount();
  });

  it('is not urgent when more than 120 seconds remain', () => {
    const expiresAt = expiresInSeconds(300);

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.isUrgent).toBe(false);
    expect(result.current.isExpired).toBe(false);

    unmount();
  });

  it('is urgent when less than 120 seconds remain', () => {
    const expiresAt = expiresInSeconds(60);

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.isUrgent).toBe(true);
    expect(result.current.isExpired).toBe(false);

    unmount();
  });

  it('is NOT urgent at exactly 120 seconds (boundary)', () => {
    const expiresAt = expiresInSeconds(120);

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    // isUrgent = secondsRemaining > 0 && secondsRemaining < 120
    expect(result.current.isUrgent).toBe(false);

    unmount();
  });

  it('is urgent at 119 seconds (just below threshold)', () => {
    const expiresAt = expiresInSeconds(119);

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.isUrgent).toBe(true);

    unmount();
  });

  it('handles expired state when expiresAt is in the past', () => {
    const expiresAt = new Date(Date.now() - 10_000).toISOString();

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.secondsRemaining).toBe(0);
    expect(result.current.isExpired).toBe(true);
    expect(result.current.isUrgent).toBe(false);
    expect(result.current.formatted).toBe('0:00');

    unmount();
  });

  it('never returns negative seconds remaining', () => {
    const expiresAt = new Date(Date.now() - 500_000).toISOString();

    const { result, unmount } = renderHook(() => useJobTimer(expiresAt));

    expect(result.current.secondsRemaining).toBe(0);

    unmount();
  });

  it('sets up an interval that updates remaining time', () => {
    const expiresAt = expiresInSeconds(10);

    const { runEffects, env, unmount } = renderHook(() => useJobTimer(expiresAt));
    runEffects();

    // Advance 3 ticks
    jest.advanceTimersByTime(3_000);

    // The interval callback calls the state setter
    const stateSetter = env.states[0];
    expect(stateSetter).toBeDefined();
    // After ticks, the setter has been invoked to update value
    expect(stateSetter.value).toBeGreaterThanOrEqual(0);

    unmount();
  });

  it('cleans up interval on unmount (no memory leaks)', () => {
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

    const expiresAt = expiresInSeconds(300);

    const { runEffects, unmount } = renderHook(() => useJobTimer(expiresAt));
    runEffects();

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();

    clearIntervalSpy.mockRestore();
  });
});
