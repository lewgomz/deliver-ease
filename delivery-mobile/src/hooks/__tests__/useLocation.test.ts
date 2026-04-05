/**
 * Tests for useLocation hook
 *
 * Covers: requests permission before watching, cleans up subscription on unmount,
 * handles permission denied.
 */

// ── React mock (must be before hook imports) ──

import { mockUseState, mockUseEffect, mockUseRef } from './renderHook';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (init: unknown) => mockUseState(init),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
  useRef: (init: unknown) => mockUseRef(init),
}));

// ── Module mocks ──

const mockRemove = jest.fn();
const mockWatchPositionAsync = jest.fn().mockResolvedValue({ remove: mockRemove });
const mockGetCurrentPositionAsync = jest.fn().mockResolvedValue({
  coords: { latitude: 37.7749, longitude: -122.4194 },
  timestamp: Date.now(),
});
const mockGetLastKnownPositionAsync = jest.fn().mockResolvedValue(null);
const mockGetForegroundPermissionsAsync = jest.fn();
const mockRequestForegroundPermissionsAsync = jest.fn();

jest.mock('expo-location', () => ({
  getCurrentPositionAsync: mockGetCurrentPositionAsync,
  getLastKnownPositionAsync: mockGetLastKnownPositionAsync,
  watchPositionAsync: mockWatchPositionAsync,
  getForegroundPermissionsAsync: mockGetForegroundPermissionsAsync,
  requestForegroundPermissionsAsync: mockRequestForegroundPermissionsAsync,
  Accuracy: {
    Balanced: 3,
    High: 4,
  },
}));

import { renderHook } from './renderHook';
import { useLocation } from '../useLocation';

// ── Helpers ──

function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// ── Tests ──

describe('useLocation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns initial state with null location and null permission', () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const { result, unmount } = renderHook(() => useLocation());

    expect(result.current.location).toBeNull();
    expect(result.current.hasPermission).toBeNull();
    expect(typeof result.current.requestPermission).toBe('function');

    unmount();
  });

  it('checks existing permissions on mount effect', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const { runEffects, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();

    expect(mockGetForegroundPermissionsAsync).toHaveBeenCalledTimes(1);

    unmount();
  });

  it('starts watching when permission is already granted', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const { runEffects, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();
    await flushPromises();

    expect(mockGetCurrentPositionAsync).toHaveBeenCalled();
    expect(mockWatchPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        accuracy: 4, // Accuracy.High
        timeInterval: 3000,
        distanceInterval: 5,
      }),
      expect.any(Function),
    );

    unmount();
  });

  it('auto-requests permission when status is not granted', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    mockRequestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const { runEffects, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();
    await flushPromises();

    expect(mockRequestForegroundPermissionsAsync).toHaveBeenCalled();

    unmount();
  });

  it('does not start watching when permission is denied', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    mockRequestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });

    const { runEffects, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();
    await flushPromises();

    expect(mockWatchPositionAsync).not.toHaveBeenCalled();

    unmount();
  });

  it('cleans up location subscription on unmount', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const { runEffects, env, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();
    await flushPromises();

    // Ensure the subscription ref has been populated
    const subRef = env.refs.find(
      (ref) => ref.current && typeof (ref.current as { remove?: unknown }).remove === 'function',
    );

    unmount();

    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  it('falls back to last known position when getCurrentPositionAsync fails', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mockGetCurrentPositionAsync.mockRejectedValueOnce(new Error('Position unavailable'));
    mockGetLastKnownPositionAsync.mockResolvedValueOnce({
      coords: { latitude: 40.0, longitude: -74.0 },
      timestamp: Date.now(),
    });

    const { runEffects, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();
    await flushPromises();

    expect(mockGetLastKnownPositionAsync).toHaveBeenCalled();

    unmount();
  });

  it('provides a requestPermission function', () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    mockRequestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });

    const { result, unmount } = renderHook(() => useLocation());

    expect(typeof result.current.requestPermission).toBe('function');

    unmount();
  });

  it('calls requestForegroundPermissionsAsync when requestPermission is invoked', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    mockRequestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const { result, runEffects, unmount } = renderHook(() => useLocation());
    runEffects();

    await flushPromises();

    mockRequestForegroundPermissionsAsync.mockClear();
    await result.current.requestPermission();

    expect(mockRequestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);

    unmount();
  });
});
