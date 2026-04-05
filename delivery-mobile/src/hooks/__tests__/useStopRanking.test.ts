/**
 * Tests for useStopRanking hook
 *
 * Covers: ranks by nearest correctly, handles OSRM failure gracefully,
 * cancels on unmount.
 */

// ── React mock (must be before hook imports) ──

import { mockUseState, mockUseEffect, mockUseRef } from './renderHook';
import { StopStatus } from 'delivery-shared';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (init: unknown) => mockUseState(init),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
  useRef: (init: unknown) => mockUseRef(init),
}));

// ── Module mocks ──

const mockFetchTable = jest.fn();

jest.mock('../../services/osrm/osrm.client', () => ({
  fetchTable: (...args: unknown[]) => mockFetchTable(...args),
}));

jest.mock('../../utils/geo', () => ({
  haversineDistance: jest.fn(() => 1_000), // Always 1km — exceeds debounce threshold
}));

jest.mock('../../services/osrm/osrm.config', () => ({
  TABLE_MAX_STOPS: 25,
  STOP_RANKING_DEBOUNCE_METERS: 500,
}));

import { renderHook } from './renderHook';
import { useStopRanking } from '../useStopRanking';
import type { Coordinate } from '../../services/osrm/osrm.types';

// ── Helpers ──

function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function makeStop(id: string, lat: number, lng: number) {
  return {
    id,
    jobId: 'job-1',
    stopOrder: 1,
    status: StopStatus.PENDING,
    recipientName: `Recipient ${id}`,
    address: `Address ${id}`,
    lat,
    lng,
    createdAt: new Date().toISOString(),
  };
}

const driverLocation: Coordinate = { latitude: 37.7749, longitude: -122.4194 };

// ── Tests ──

describe('useStopRanking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns initial empty state', () => {
    mockFetchTable.mockResolvedValue([]);

    const { result, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops: [],
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    expect(result.current.rankedStops).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();

    unmount();
  });

  it('calls fetchTable with driver location and stop coordinates', async () => {
    const stops = [
      makeStop('stop-1', 37.78, -122.42),
      makeStop('stop-2', 37.79, -122.43),
    ];

    mockFetchTable.mockResolvedValue([
      { index: 0, travelTimeSeconds: 300, distanceMeters: 1000 },
      { index: 1, travelTimeSeconds: 100, distanceMeters: 500 },
    ]);

    const { runEffects, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    expect(mockFetchTable).toHaveBeenCalledWith(
      driverLocation,
      [
        { latitude: 37.78, longitude: -122.42 },
        { latitude: 37.79, longitude: -122.43 },
      ],
      expect.any(AbortSignal),
    );

    unmount();
  });

  it('ranks stops by travel time ascending (nearest first)', async () => {
    const stops = [
      makeStop('stop-1', 37.78, -122.42),
      makeStop('stop-2', 37.79, -122.43),
      makeStop('stop-3', 37.77, -122.41),
    ];

    mockFetchTable.mockResolvedValue([
      { index: 0, travelTimeSeconds: 300, distanceMeters: 1000 },
      { index: 1, travelTimeSeconds: 100, distanceMeters: 500 },
      { index: 2, travelTimeSeconds: 200, distanceMeters: 750 },
    ]);

    const { runEffects, env, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    // rankedStops is states[0]
    const ranked = env.states[0].value as Array<{ id: string; travelTimeSeconds: number | null }>;

    expect(ranked).toHaveLength(3);
    expect(ranked[0].id).toBe('stop-2');
    expect(ranked[0].travelTimeSeconds).toBe(100);
    expect(ranked[1].id).toBe('stop-3');
    expect(ranked[1].travelTimeSeconds).toBe(200);
    expect(ranked[2].id).toBe('stop-1');
    expect(ranked[2].travelTimeSeconds).toBe(300);

    unmount();
  });

  it('sorts null travel times to the end', async () => {
    const stops = [
      makeStop('stop-1', 37.78, -122.42),
      makeStop('stop-2', 37.79, -122.43),
    ];

    mockFetchTable.mockResolvedValue([
      { index: 0, travelTimeSeconds: null, distanceMeters: null },
      { index: 1, travelTimeSeconds: 200, distanceMeters: 750 },
    ]);

    const { runEffects, env, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    const ranked = env.states[0].value as Array<{ id: string; travelTimeSeconds: number | null }>;
    expect(ranked[0].travelTimeSeconds).toBe(200);
    expect(ranked[1].travelTimeSeconds).toBeNull();

    unmount();
  });

  it('filters out completed and skipped stops before fetching', async () => {
    const stops = [
      makeStop('stop-1', 37.78, -122.42),
      makeStop('stop-2', 37.79, -122.43),
      makeStop('stop-3', 37.77, -122.41),
    ];

    mockFetchTable.mockResolvedValue([
      { index: 0, travelTimeSeconds: 100, distanceMeters: 500 },
    ]);

    const { runEffects, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: ['stop-1'],
        skippedStopIds: ['stop-2'],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    expect(mockFetchTable).toHaveBeenCalledWith(
      driverLocation,
      [{ latitude: 37.77, longitude: -122.41 }],
      expect.any(AbortSignal),
    );

    unmount();
  });

  it('handles OSRM failure gracefully by setting error state', async () => {
    const stops = [makeStop('stop-1', 37.78, -122.42)];

    mockFetchTable.mockRejectedValue(new Error('Network timeout'));

    const { runEffects, env, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    // error is states[2]: [rankedStops, isLoading, error]
    const errorState = env.states[2];
    expect(errorState.value).toBe('Network timeout');

    unmount();
  });

  it('does not fetch when disabled', () => {
    const stops = [makeStop('stop-1', 37.78, -122.42)];

    const { runEffects, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: false,
      }),
    );

    runEffects();

    expect(mockFetchTable).not.toHaveBeenCalled();

    unmount();
  });

  it('does not fetch when driverLocation is null', () => {
    const stops = [makeStop('stop-1', 37.78, -122.42)];

    const { runEffects, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation: null,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();

    expect(mockFetchTable).not.toHaveBeenCalled();

    unmount();
  });

  it('sets empty rankedStops when all stops are completed', () => {
    const stops = [makeStop('stop-1', 37.78, -122.42)];

    const { runEffects, env, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: ['stop-1'],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();

    expect(mockFetchTable).not.toHaveBeenCalled();
    expect(env.states[0].value).toEqual([]);

    unmount();
  });

  it('aborts in-flight request on unmount via cleanup', async () => {
    const stops = [makeStop('stop-1', 37.78, -122.42)];

    let capturedSignal: AbortSignal | undefined;
    mockFetchTable.mockImplementation(
      (_origin: Coordinate, _dests: Coordinate[], signal: AbortSignal) => {
        capturedSignal = signal;
        return new Promise(() => {
          // Never resolves
        });
      },
    );

    const { runEffects, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();

    expect(capturedSignal).toBeDefined();
    expect(capturedSignal!.aborted).toBe(false);

    unmount();

    expect(capturedSignal!.aborted).toBe(true);
  });

  it('silently ignores AbortError (no error state set)', async () => {
    const stops = [makeStop('stop-1', 37.78, -122.42)];

    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    mockFetchTable.mockRejectedValue(abortError);

    const { runEffects, env, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    const errorState = env.states[2];
    expect(errorState.value).toBeNull();

    unmount();
  });

  it('caps stops at TABLE_MAX_STOPS (25)', async () => {
    const stops = Array.from({ length: 30 }, (_, i) =>
      makeStop(`stop-${i}`, 37.77 + i * 0.001, -122.42 + i * 0.001),
    );

    mockFetchTable.mockResolvedValue(
      Array.from({ length: 25 }, (_, i) => ({
        index: i,
        travelTimeSeconds: i * 10,
        distanceMeters: i * 100,
      })),
    );

    const { runEffects, unmount } = renderHook(() =>
      useStopRanking({
        driverLocation,
        stops,
        completedStopIds: [],
        skippedStopIds: [],
        enabled: true,
      }),
    );

    runEffects();
    await flushPromises();

    const destinations = mockFetchTable.mock.calls[0][1] as Coordinate[];
    expect(destinations).toHaveLength(25);

    unmount();
  });
});
