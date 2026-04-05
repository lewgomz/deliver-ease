import { apiClient } from './client';
import type { StopDto, PackageDto, SkipReason } from 'delivery-shared';

export const stopsApi = {
  getById: (id: string) =>
    apiClient.get<StopDto>(`/stops/${id}`).then((r) => r.data),

  arrive: (id: string) =>
    apiClient.post<StopDto>(`/stops/${id}/arrive`).then((r) => r.data),

  complete: (id: string, force = false) =>
    apiClient.post<StopDto>(`/stops/${id}/complete${force ? '?force=true' : ''}`).then((r) => r.data),

  skip: (id: string, reason: SkipReason, note?: string) =>
    apiClient.post<StopDto>(`/stops/${id}/skip`, { reason, note }).then((r) => r.data),

  uploadPhoto: (id: string, formData: FormData) =>
    apiClient.post<StopDto>(`/stops/${id}/photo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data),

  getPackages: (id: string) =>
    apiClient.get<PackageDto[]>(`/stops/${id}/packages`).then((r) => r.data),
};
