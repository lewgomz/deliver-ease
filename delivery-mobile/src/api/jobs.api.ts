import { apiClient } from './client';
import type { JobDto, JobDetailDto, CompletedJobDto, JobSortField, SortOrder } from 'delivery-shared';

interface GetAvailableParams {
  page?: number;
  limit?: number;
  sortBy?: JobSortField;
  sortOrder?: SortOrder;
}

export const jobsApi = {
  getAvailable: ({ page = 1, limit = 20, sortBy, sortOrder }: GetAvailableParams = {}) =>
    apiClient.get<{ items: JobDto[]; meta: object }>('/jobs', { params: { status: 'AVAILABLE', page, limit, sortBy, sortOrder } }).then((r) => r.data),

  getMine: () =>
    apiClient.get<JobDto[]>('/jobs/mine').then((r) => r.data),

  getById: (id: string) =>
    apiClient.get<JobDetailDto>(`/jobs/${id}`).then((r) => r.data),

  accept: (id: string) =>
    apiClient.post<JobDto>(`/jobs/${id}/accept`).then((r) => r.data),

  start: (id: string) =>
    apiClient.post<JobDto>(`/jobs/${id}/start`).then((r) => r.data),

  cancel: (id: string) =>
    apiClient.post<JobDto>(`/jobs/${id}/cancel`).then((r) => r.data),

  complete: (id: string) =>
    apiClient.post<JobDto>(`/jobs/${id}/complete`).then((r) => r.data),

  getCompleted: (page = 1, limit = 20) =>
    apiClient.get<{ items: CompletedJobDto[]; meta: object }>('/jobs/completed', { params: { page, limit } }).then((r) => r.data),

  getStops: (id: string) =>
    apiClient.get(`/jobs/${id}/stops`).then((r) => r.data),
};
