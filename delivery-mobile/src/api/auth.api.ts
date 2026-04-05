import { apiClient } from './client';
import type { LoginRequestDto, LoginResponseDto, AnalyticsResponseDto } from 'delivery-shared';

export const authApi = {
  login: (dto: LoginRequestDto) =>
    apiClient.post<LoginResponseDto>('/auth/login', dto).then((r) => r.data),

  getMe: () =>
    apiClient.get('/auth/me').then((r) => r.data),

  getStats: () =>
    apiClient.get('/auth/me/stats').then((r) => r.data),

  getAnalytics: (from: string, to: string) =>
    apiClient.get<AnalyticsResponseDto>(`/auth/me/analytics?from=${from}&to=${to}`).then((r) => r.data),
};
