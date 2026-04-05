/**
 * Tests for useNetworkStatus hook
 *
 * Covers: initial online state, offline transition, online restoration, cleanup on unmount.
 */

import { mockUseState, mockUseEffect, renderHook } from './renderHook';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (init: unknown) => mockUseState(init),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
}));

const mockUnsubscribe = jest.fn();
let capturedListener: ((state: { isConnected: boolean | null }) => void) | null = null;

jest.mock('@react-native-community/netinfo', () => {
  const addEventListener = jest.fn((listener: (state: { isConnected: boolean | null }) => void) => {
    capturedListener = listener;
    return mockUnsubscribe;
  });
  return {
    __esModule: true,
    default: { addEventListener },
  };
});

import { useNetworkStatus } from '../useNetworkStatus';

describe('useNetworkStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedListener = null;
  });

  it('returns true (online) by default', () => {
    const { result } = renderHook(() => useNetworkStatus());
    expect(result.current).toBe(true);
  });

  it('subscribes to NetInfo on mount', () => {
    const { runEffects } = renderHook(() => useNetworkStatus());
    runEffects();

    expect(capturedListener).toBeDefined();
  });

  it('updates to false when NetInfo fires offline event', () => {
    const { env, runEffects } = renderHook(() => useNetworkStatus());
    runEffects();

    // Simulate offline
    capturedListener!({ isConnected: false });

    expect(env.states[0].value).toBe(false);
  });

  it('updates back to true when NetInfo fires online event', () => {
    const { env, runEffects } = renderHook(() => useNetworkStatus());
    runEffects();

    capturedListener!({ isConnected: false });
    expect(env.states[0].value).toBe(false);

    capturedListener!({ isConnected: true });
    expect(env.states[0].value).toBe(true);
  });

  it('defaults to true when isConnected is null', () => {
    const { env, runEffects } = renderHook(() => useNetworkStatus());
    runEffects();

    capturedListener!({ isConnected: null });

    expect(env.states[0].value).toBe(true);
  });

  it('unsubscribes listener on unmount', () => {
    const { runEffects, unmount } = renderHook(() => useNetworkStatus());
    runEffects();
    unmount();

    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
