import { useQuery, useQueryClient } from '@tanstack/react-query';
import { jobsApi } from '../api/jobs.api';
import type { JobDto, CompletedJobDto, JobSortField, SortOrder } from 'delivery-shared';
import { useNetworkStatus } from './useNetworkStatus';
import { POLLING_CONFIG } from '../config/app.config';

interface UseJobsOptions {
  sortBy?: JobSortField;
  sortOrder?: SortOrder;
}

export function useJobs(options: UseJobsOptions = {}) {
  const queryClient = useQueryClient();
  const { sortBy, sortOrder } = options;
  const isOnline = useNetworkStatus();

  const query = useQuery({
    queryKey: ['jobs', 'available', sortBy, sortOrder],
    queryFn: () => jobsApi.getAvailable({ sortBy, sortOrder }),
    refetchInterval: isOnline ? POLLING_CONFIG.JOBS_REFETCH_MS : false,
    staleTime: POLLING_CONFIG.STALE_TIME_MS,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['jobs', 'available'] });
    queryClient.invalidateQueries({ queryKey: ['jobs', 'mine'] });
  };

  return { ...query, jobs: (query.data as { items: JobDto[] } | undefined)?.items ?? [], invalidate };
}

export function useMyJobs() {
  const isOnline = useNetworkStatus();

  return useQuery({
    queryKey: ['jobs', 'mine'],
    queryFn: () => jobsApi.getMine(),
    refetchInterval: isOnline ? POLLING_CONFIG.JOBS_REFETCH_MS : false,
  });
}

export function useJob(id: string) {
  return useQuery({
    queryKey: ['jobs', id],
    queryFn: () => jobsApi.getById(id),
    enabled: Boolean(id),
  });
}

export function useCompletedJobs() {
  const query = useQuery({
    queryKey: ['jobs', 'completed'],
    queryFn: () => jobsApi.getCompleted(),
  });

  return {
    ...query,
    completedJobs: (query.data as { items: CompletedJobDto[] } | undefined)?.items ?? [],
  };
}

export function useJobStops(jobId: string) {
  return useQuery({
    queryKey: ['jobs', jobId, 'stops'],
    queryFn: () => jobsApi.getStops(jobId),
    enabled: Boolean(jobId),
  });
}
