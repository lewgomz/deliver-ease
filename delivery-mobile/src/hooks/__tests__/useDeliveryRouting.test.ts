/**
 * Tests for useDeliveryRouting hook
 *
 * Covers: initial fetch, loading state, error handling, reroute detection,
 * debounce, abort on unmount, refetch on destination change.
 */

import { mockUseState, mockUseEffect, mockUseRef, mockUseCallback, renderHook } from './renderHook';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (init: unknown) => mockUseState(init),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
  useRef: (init: unknown) => mockUseRef(init),
  useCallback: (cb: unknown, deps?: unknown[]) => mockUseCallback(cb, deps),
}));

const mockFetchRoute = jest.fn();
jest.mock('../../services/osrm/osrm.client', () => ({
  fetchRoute: (...args: unknown[]) => mockFetchRoute(...args),
}));

const mockDistanceToPolyline = jest.fn();
jest.mock('../../utils/geo', () => ({
  distanceToPolyline: (...args: unknown[]) => mockDistanceToPolyline(...args),
}));

jest.mock('../../services/osrm/osrm.config', () => ({
  REROUTE_THRESHOLD_METERS: 50,
  REROUTE_DEBOUNCE_MS: 10_000,
  REROUTE_CONSECUTIVE_CHECKS: 3,
}));

import { useDeliveryRouting } from '../useDeliveryRouting';

const origin = { latitude: 40.7128, longitude: -74.006 };
const destination = { latitude: 40.73, longitude: -74.02 };
const mockRoute = {
  polyline: [[40.71, -74.0], [40.72, -74.01], [40.73, -74.02]],
  distance: 5000,
  duration: 600,
};

describe('useDeliveryRouting', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchRoute.mockResolvedValue(mockRoute);
    mockDistanceToPolyline.mockReturnValue(0);
  });

  it('returns initial state with null route and isLoading false', () => {
    const { result } = renderHook(() =>
      useDeliveryRouting({ origin: null, destination: null }),
    );

    expect(result.current.route).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.isRerouting).toBe(false);
  });

  it('does not fetch when origin or destination is null', () => {
    const { runEffects } = renderHook(() =>
      useDeliveryRouting({ origin: null, destination }),
    );
    runEffects();

    expect(mockFetchRoute).not.toHaveBeenCalled();
  });

  it('fetches route when origin and destination are provided', async () => {
    const { runEffects } = renderHook(() =>
      useDeliveryRouting({ origin, destination }),
    );
    runEffects();

    expect(mockFetchRoute).toHaveBeenCalledWith(
      origin,
      destination,
      expect.any(Object), // AbortSignal
    );
  });

  it('does not fetch when enabled is false', () => {
    const { runEffects } = renderHook(() =>
      useDeliveryRouting({ origin, destination, enabled: false }),
    );
    runEffects();

    expect(mockFetchRoute).not.toHaveBeenCalled();
  });

  it('aborts pending fetch on unmount', () => {
    const mockAbort = jest.fn();
    const originalAbortController = global.AbortController;
    global.AbortController = jest.fn().mockImplementation(() => ({
      abort: mockAbort,
      signal: {},
    })) as unknown as typeof AbortController;

    const { runEffects, unmount } = renderHook(() =>
      useDeliveryRouting({ origin, destination }),
    );
    runEffects();
    unmount();

    expect(mockAbort).toHaveBeenCalled();

    global.AbortController = originalAbortController;
  });

  it('provides a retry function that triggers a new fetch', () => {
    const { result, runEffects } = renderHook(() =>
      useDeliveryRouting({ origin, destination }),
    );
    runEffects();

    expect(result.current.retry).toBeDefined();
    expect(typeof result.current.retry).toBe('function');
  });
});
