/**
 * Tests for useStopPackages hook
 *
 * Covers: query configuration, enabled flag, stopId parameter passing.
 */

let capturedQueryConfig: Record<string, unknown> | null = null;

jest.mock('@tanstack/react-query', () => ({
  useQuery: jest.fn((config: Record<string, unknown>) => {
    capturedQueryConfig = config;
    return { data: [{ id: 'pkg-1', barcode: 'ABC' }], isLoading: false };
  }),
}));

jest.mock('../../api/stops.api', () => ({
  stopsApi: {
    getPackages: jest.fn().mockResolvedValue([{ id: 'pkg-1', barcode: 'ABC' }]),
  },
}));

import { useStopPackages } from '../useStopPackages';
import { stopsApi } from '../../api/stops.api';

describe('useStopPackages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedQueryConfig = null;
  });

  it('passes stopId to stopsApi.getPackages via queryFn', () => {
    useStopPackages('stop-123');

    expect(capturedQueryConfig).toBeDefined();
    expect(capturedQueryConfig!.queryKey).toEqual(['stops', 'stop-123', 'packages']);

    // Execute the queryFn to verify it calls the API
    const queryFn = capturedQueryConfig!.queryFn as () => Promise<unknown>;
    queryFn();

    expect(stopsApi.getPackages).toHaveBeenCalledWith('stop-123');
  });

  it('enables query when stopId is provided', () => {
    useStopPackages('stop-123');

    expect(capturedQueryConfig!.enabled).toBe(true);
  });

  it('disables query when stopId is empty string', () => {
    useStopPackages('');

    expect(capturedQueryConfig!.enabled).toBe(false);
  });
});
