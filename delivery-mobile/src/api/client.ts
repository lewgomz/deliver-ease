import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_CONFIG } from '../config/app.config';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: API_CONFIG.TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let refreshRetryCount = 0;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(cb: (token: string) => void): void {
  refreshSubscribers.push(cb);
}

function onRefreshed(token: string): void {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

function getReadableError(error: AxiosError): string {
  if (!error.response) {
    if (error.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
    if (error.code === 'ERR_NETWORK') return 'No internet connection. Check your network.';
    return 'Unable to reach the server. Please try again.';
  }
  if (error.response.status === 429) return 'Too many requests. Please wait a moment.';
  if (error.response.status >= 500) return 'Server error. Please try again later.';
  return '';
}

// Request interceptor: attach JWT
apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await SecureStore.getItemAsync('accessToken');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: unwrap data, handle 401 + refresh
apiClient.interceptors.response.use(
  (response) => {
    // Unwrap ApiResponse<T>.data
    if (response.data && response.data.success === true && 'data' in response.data) {
      return { ...response, data: response.data.data };
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    const requestUrl = originalRequest.url ?? '';
    const isAuthEndpoint = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh((token) => {
            if (originalRequest.headers) {
              (originalRequest.headers as Record<string, string>).Authorization = `Bearer ${token}`;
            }
            resolve(apiClient(originalRequest));
          });
        });
      }

      if (refreshRetryCount >= API_CONFIG.MAX_REFRESH_RETRIES) {
        refreshRetryCount = 0;
        await SecureStore.deleteItemAsync('accessToken');
        await SecureStore.deleteItemAsync('refreshToken');
        authLogoutCallback?.();
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }

      originalRequest._retry = true;
      isRefreshing = true;
      refreshRetryCount++;

      try {
        const refreshToken = await SecureStore.getItemAsync('refreshToken');
        if (!refreshToken) throw new Error('No refresh token');

        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        const newAccessToken = data.data.accessToken;
        const newRefreshToken = data.data.refreshToken;

        await SecureStore.setItemAsync('accessToken', newAccessToken);
        await SecureStore.setItemAsync('refreshToken', newRefreshToken);

        onRefreshed(newAccessToken);
        isRefreshing = false;
        refreshRetryCount = 0;

        if (originalRequest.headers) {
          (originalRequest.headers as Record<string, string>).Authorization = `Bearer ${newAccessToken}`;
        }
        return apiClient(originalRequest);
      } catch {
        isRefreshing = false;
        refreshSubscribers = [];
        await SecureStore.deleteItemAsync('accessToken');
        await SecureStore.deleteItemAsync('refreshToken');
        authLogoutCallback?.();
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }
    }

    // Parse ApiErrorResponse
    const errorData = error.response?.data as { error?: { code: string; message: string } } | undefined;
    if (errorData?.error) {
      const apiError = new Error(errorData.error.message) as Error & { code: string };
      apiError.code = errorData.error.code;
      return Promise.reject(apiError);
    }

    // Readable network/server error
    const readable = getReadableError(error);
    if (readable) {
      return Promise.reject(new Error(readable));
    }

    return Promise.reject(error);
  },
);

let authLogoutCallback: (() => void) | null = null;

export function setAuthLogoutCallback(cb: () => void): void {
  authLogoutCallback = cb;
}
