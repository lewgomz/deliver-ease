/**
 * Tests for useSSE hook
 *
 * Covers: connect on mount, reconnect after error with delay,
 * close on unmount, pause when app goes background.
 */

// ── React mock (must be before hook imports) ──

import { mockUseState, mockUseEffect, mockUseRef } from './renderHook';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (init: unknown) => mockUseState(init),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
  useRef: (init: unknown) => mockUseRef(init),
}));

// ── Other mocks ──

const mockClose = jest.fn();
const mockAddEventListener = jest.fn();
let latestEventSource: { close: jest.Mock; addEventListener: jest.Mock };

jest.mock('react-native-sse', () => ({
  default: jest.fn().mockImplementation(() => {
    latestEventSource = {
      close: mockClose,
      addEventListener: mockAddEventListener,
    };
    return latestEventSource;
  }),
}));

const mockAppStateRemove = jest.fn();
let capturedAppStateHandler: ((state: string) => void) | null = null;

jest.mock('react-native', () => ({
  AppState: {
    addEventListener: jest.fn((_event: string, handler: (state: string) => void) => {
      capturedAppStateHandler = handler;
      return { remove: mockAppStateRemove };
    }),
  },
}));

const mockInvalidateQueries = jest.fn();
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: jest.fn(() => ({
    invalidateQueries: mockInvalidateQueries,
  })),
}));

jest.mock('../../stores/authStore', () => ({
  useAuthStore: jest.fn((selector: (s: { accessToken: string | null }) => unknown) =>
    selector({ accessToken: 'test-token' }),
  ),
}));

jest.mock('../../stores/notificationStore', () => ({
  useNotificationStore: {
    getState: jest.fn(() => ({ addNotification: jest.fn() })),
  },
}));

jest.mock('../../stores/newJobsStore', () => ({
  useNewJobsStore: {
    getState: jest.fn(() => ({ addRecentJob: jest.fn() })),
  },
}));

jest.mock('../../stores/notificationPrefsStore', () => ({
  useNotificationPrefsStore: {
    getState: jest.fn(() => ({ isEnabled: jest.fn(() => true) })),
  },
}));

jest.mock('../../utils/toast', () => ({
  showSuccessToast: jest.fn(),
}));

import { renderHook } from './renderHook';
import { useSSE } from '../useSSE';

// ── Tests ──

describe('useSSE', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    capturedAppStateHandler = null;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('connects on mount when accessToken is present', () => {
    const RNEventSource = require('react-native-sse').default;

    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    expect(RNEventSource).toHaveBeenCalledTimes(1);
    expect(RNEventSource).toHaveBeenCalledWith(
      expect.stringContaining('/jobs/events'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
      }),
    );

    unmount();
  });

  it('does not connect when accessToken is null', () => {
    const { useAuthStore } = require('../../stores/authStore');
    useAuthStore.mockImplementation(
      (selector: (s: { accessToken: string | null }) => unknown) =>
        selector({ accessToken: null }),
    );

    const RNEventSource = require('react-native-sse').default;
    RNEventSource.mockClear();

    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    expect(RNEventSource).not.toHaveBeenCalled();

    // Restore
    useAuthStore.mockImplementation(
      (selector: (s: { accessToken: string | null }) => unknown) =>
        selector({ accessToken: 'test-token' }),
    );

    unmount();
  });

  it('reconnects after error with 5-second delay', () => {
    const RNEventSource = require('react-native-sse').default;

    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    const errorCall = mockAddEventListener.mock.calls.find(
      (call: [string, () => void]) => call[0] === 'error',
    );
    expect(errorCall).toBeDefined();

    const errorHandler = errorCall![1] as () => void;
    RNEventSource.mockClear();

    // Trigger error — closes and schedules reconnect
    errorHandler();

    expect(mockClose).toHaveBeenCalled();
    expect(RNEventSource).not.toHaveBeenCalled();

    // Advance past RECONNECT_INTERVAL (5000ms)
    jest.advanceTimersByTime(5_000);

    expect(RNEventSource).toHaveBeenCalledTimes(1);

    unmount();
  });

  it('closes EventSource and clears reconnect timer on unmount', () => {
    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    mockClose.mockClear();
    unmount();

    expect(mockClose).toHaveBeenCalled();
    expect(mockAppStateRemove).toHaveBeenCalled();
  });

  it('pauses connection when app goes to background', () => {
    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    expect(capturedAppStateHandler).toBeDefined();
    mockClose.mockClear();

    capturedAppStateHandler!('background');

    expect(mockClose).toHaveBeenCalled();

    unmount();
  });

  it('reconnects when app returns from background to active', () => {
    const RNEventSource = require('react-native-sse').default;

    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    capturedAppStateHandler!('background');
    RNEventSource.mockClear();

    capturedAppStateHandler!('active');

    expect(RNEventSource).toHaveBeenCalledTimes(1);

    unmount();
  });

  it('registers listeners for all SSE event types', () => {
    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    const registeredEvents = mockAddEventListener.mock.calls.map(
      (call: [string]) => call[0],
    );

    expect(registeredEvents).toContain('job_available');
    expect(registeredEvents).toContain('job_claimed');
    expect(registeredEvents).toContain('job_expired');
    expect(registeredEvents).toContain('error');

    unmount();
  });

  it('does not reconnect twice when error fires rapidly (timer is cleared)', () => {
    const RNEventSource = require('react-native-sse').default;

    const { runEffects, unmount } = renderHook(() => useSSE());
    runEffects();

    const errorCall = mockAddEventListener.mock.calls.find(
      (call: [string, () => void]) => call[0] === 'error',
    );
    const errorHandler = errorCall![1] as () => void;

    RNEventSource.mockClear();

    // Fire error twice rapidly
    errorHandler();
    errorHandler();

    jest.advanceTimersByTime(5_000);

    // Previous timer cleared, only one reconnect
    expect(RNEventSource).toHaveBeenCalledTimes(1);

    unmount();
  });
});
