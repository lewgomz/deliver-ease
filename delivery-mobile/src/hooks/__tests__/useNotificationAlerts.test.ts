/**
 * Tests for useNotificationAlerts hook
 *
 * Covers: first render (no notification), increased job count triggers notification,
 * decreased count does not trigger, expiry warning within 30 min.
 */

import { mockUseEffect, mockUseRef, renderHook } from './renderHook';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useEffect: (cb: () => void, deps?: unknown[]) => mockUseEffect(cb, deps),
  useRef: (init: unknown) => mockUseRef(init),
}));

const mockAddNotification = jest.fn();

jest.mock('../../stores/notificationStore', () => ({
  useNotificationStore: {
    getState: jest.fn(() => ({
      addNotification: mockAddNotification,
    })),
  },
}));

let mockMyJobs: unknown[] = [];
jest.mock('../useJobs', () => ({
  useMyJobs: jest.fn(() => ({
    data: mockMyJobs,
  })),
}));

import { useNotificationAlerts } from '../useNotificationAlerts';

const makeJobDto = (overrides: Record<string, unknown> = {}) => ({
  id: 'job-1',
  status: 'ACCEPTED',
  scheduledEnd: new Date(Date.now() + 2 * 60 * 60_000).toISOString(), // 2 hours from now
  ...overrides,
});

describe('useNotificationAlerts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMyJobs = [];
  });

  it('does NOT trigger notification on first render (lastAssignedCountRef starts as null)', () => {
    mockMyJobs = [makeJobDto()];

    const { runEffects } = renderHook(() => useNotificationAlerts());
    runEffects();

    // First render: ref goes from null to 1, no notification because null check
    expect(mockAddNotification).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'routes_assigned' }),
    );
  });

  it('triggers routes_assigned notification when job count increases after first render', () => {
    // Simulate: ref was previously set to 1 (from a prior render cycle)
    // Now 2 jobs appear
    mockMyJobs = [makeJobDto(), makeJobDto({ id: 'job-2' })];

    const { env, runEffects } = renderHook(() => useNotificationAlerts());

    // Override ref to simulate prior render state: lastAssignedCountRef was 1
    env.refs[0].current = 1;
    // Reset lastExpiryAlertRef to avoid interference
    env.refs[1].current = Date.now();

    runEffects();

    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'routes_assigned',
        title: '2 routes assigned',
      }),
    );
  });

  it('does NOT trigger notification when job count decreases', () => {
    // Simulate: ref was 2, now only 1 job
    mockMyJobs = [makeJobDto()];

    const { env, runEffects } = renderHook(() => useNotificationAlerts());

    // Override ref: previously had 2 jobs
    env.refs[0].current = 2;
    env.refs[1].current = Date.now();

    runEffects();

    expect(mockAddNotification).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'routes_assigned' }),
    );
  });

  it('triggers expiry warning when job scheduledEnd is within 30 minutes', () => {
    const expiringSoon = makeJobDto({
      scheduledEnd: new Date(Date.now() + 15 * 60_000).toISOString(), // 15 min from now
    });
    mockMyJobs = [expiringSoon];

    const { env, runEffects } = renderHook(() => useNotificationAlerts());

    // Set last assigned count so we skip the "new routes" logic
    env.refs[0].current = 1;
    // Set last expiry alert to 0 (long ago) to bypass throttle
    env.refs[1].current = 0;

    runEffects();

    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'routes_expiring',
        title: '1 route expiring soon',
      }),
    );
  });

  it('does NOT trigger expiry warning for jobs more than 30 minutes away', () => {
    const farAway = makeJobDto({
      scheduledEnd: new Date(Date.now() + 2 * 60 * 60_000).toISOString(), // 2 hours away
    });
    mockMyJobs = [farAway];

    const { env, runEffects } = renderHook(() => useNotificationAlerts());
    env.refs[0].current = 1;
    env.refs[1].current = 0;

    runEffects();

    expect(mockAddNotification).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'routes_expiring' }),
    );
  });

  it('throttles expiry alerts to max once per 5 minutes', () => {
    const expiringSoon = makeJobDto({
      scheduledEnd: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
    mockMyJobs = [expiringSoon];

    const { env, runEffects } = renderHook(() => useNotificationAlerts());
    env.refs[0].current = 1;
    // Set last expiry alert to recent time (within 5 min)
    env.refs[1].current = Date.now() - 60_000; // 1 min ago

    runEffects();

    expect(mockAddNotification).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'routes_expiring' }),
    );
  });

  it('sets lastAssignedCountRef to 0 when job list is empty', () => {
    mockMyJobs = [];

    const { env, runEffects } = renderHook(() => useNotificationAlerts());
    runEffects();

    expect(env.refs[0].current).toBe(0);
  });
});
