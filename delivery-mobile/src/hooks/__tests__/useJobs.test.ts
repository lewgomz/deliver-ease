/**
 * Tests for useJobs, useMyJobs, useJob, useCompletedJobs, useJobStops hooks
 *
 * Covers: query configuration, API delegation, polling behavior, network-aware refetch.
 */

let capturedQueryConfigs: Record<string, unknown>[] = [];
const mockInvalidateQueries = jest.fn();

jest.mock('@tanstack/react-query', () => ({
  useQuery: jest.fn((config: Record<string, unknown>) => {
    capturedQueryConfigs.push(config);
    return { data: undefined, isLoading: false };
  }),
  useQueryClient: jest.fn(() => ({
    invalidateQueries: mockInvalidateQueries,
  })),
}));

let mockIsOnline = true;
jest.mock('../useNetworkStatus', () => ({
  useNetworkStatus: jest.fn(() => mockIsOnline),
}));

jest.mock('../../api/jobs.api', () => ({
  jobsApi: {
    getAvailable: jest.fn().mockResolvedValue({ items: [] }),
    getMine: jest.fn().mockResolvedValue([]),
    getById: jest.fn().mockResolvedValue({}),
    getCompleted: jest.fn().mockResolvedValue({ items: [] }),
    getStops: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('../../config/app.config', () => ({
  POLLING_CONFIG: {
    JOBS_REFETCH_MS: 15000,
    STALE_TIME_MS: 5000,
  },
}));

import { useJobs, useMyJobs, useJob, useCompletedJobs, useJobStops } from '../useJobs';
import { jobsApi } from '../../api/jobs.api';
import { POLLING_CONFIG } from '../../config/app.config';

describe('useJobs hooks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedQueryConfigs = [];
    mockIsOnline = true;
  });

  describe('useJobs()', () => {
    it('queries with correct key including sort params', () => {
      useJobs({ sortBy: 'PAY_AMOUNT' as never, sortOrder: 'DESC' as never });

      const config = capturedQueryConfigs[0];
      expect(config.queryKey).toEqual(['jobs', 'available', 'PAY_AMOUNT', 'DESC']);
    });

    it('calls jobsApi.getAvailable with sort options via queryFn', () => {
      useJobs({ sortBy: 'PAY_AMOUNT' as never, sortOrder: 'DESC' as never });

      const queryFn = capturedQueryConfigs[0].queryFn as () => Promise<unknown>;
      queryFn();

      expect(jobsApi.getAvailable).toHaveBeenCalledWith({
        sortBy: 'PAY_AMOUNT',
        sortOrder: 'DESC',
      });
    });

    it('enables polling when online', () => {
      mockIsOnline = true;
      useJobs();

      expect(capturedQueryConfigs[0].refetchInterval).toBe(POLLING_CONFIG.JOBS_REFETCH_MS);
    });

    it('disables polling when offline', () => {
      mockIsOnline = false;
      useJobs();

      expect(capturedQueryConfigs[0].refetchInterval).toBe(false);
    });

    it('sets staleTime from config', () => {
      useJobs();

      expect(capturedQueryConfigs[0].staleTime).toBe(POLLING_CONFIG.STALE_TIME_MS);
    });

    it('invalidate() invalidates both available and mine queries', () => {
      const result = useJobs();
      result.invalidate();

      expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: ['jobs', 'available'] });
      expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: ['jobs', 'mine'] });
    });

    it('returns empty jobs array when data is undefined', () => {
      const result = useJobs();
      expect(result.jobs).toEqual([]);
    });
  });

  describe('useMyJobs()', () => {
    it('queries with mine key', () => {
      useMyJobs();

      const config = capturedQueryConfigs[0];
      expect(config.queryKey).toEqual(['jobs', 'mine']);
    });

    it('calls jobsApi.getMine', () => {
      useMyJobs();

      const queryFn = capturedQueryConfigs[0].queryFn as () => Promise<unknown>;
      queryFn();

      expect(jobsApi.getMine).toHaveBeenCalled();
    });

    it('enables polling when online', () => {
      mockIsOnline = true;
      useMyJobs();

      expect(capturedQueryConfigs[0].refetchInterval).toBe(POLLING_CONFIG.JOBS_REFETCH_MS);
    });
  });

  describe('useJob()', () => {
    it('queries with job id key', () => {
      useJob('job-123');

      const config = capturedQueryConfigs[0];
      expect(config.queryKey).toEqual(['jobs', 'job-123']);
      expect(config.enabled).toBe(true);
    });

    it('calls jobsApi.getById with correct id', () => {
      useJob('job-123');

      const queryFn = capturedQueryConfigs[0].queryFn as () => Promise<unknown>;
      queryFn();

      expect(jobsApi.getById).toHaveBeenCalledWith('job-123');
    });

    it('disables query when id is empty', () => {
      useJob('');

      expect(capturedQueryConfigs[0].enabled).toBe(false);
    });
  });

  describe('useCompletedJobs()', () => {
    it('queries with completed key', () => {
      useCompletedJobs();

      const config = capturedQueryConfigs[0];
      expect(config.queryKey).toEqual(['jobs', 'completed']);
    });

    it('returns empty completedJobs when data is undefined', () => {
      const result = useCompletedJobs();
      expect(result.completedJobs).toEqual([]);
    });
  });

  describe('useJobStops()', () => {
    it('queries with job stops key', () => {
      useJobStops('job-123');

      const config = capturedQueryConfigs[0];
      expect(config.queryKey).toEqual(['jobs', 'job-123', 'stops']);
      expect(config.enabled).toBe(true);
    });

    it('calls jobsApi.getStops with jobId', () => {
      useJobStops('job-123');

      const queryFn = capturedQueryConfigs[0].queryFn as () => Promise<unknown>;
      queryFn();

      expect(jobsApi.getStops).toHaveBeenCalledWith('job-123');
    });
  });
});
