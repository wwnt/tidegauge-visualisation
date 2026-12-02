import axios, { AxiosError, type AxiosInstance } from 'axios';
import commonConfig from '@/config/common';

export class ApiError extends Error {
  status?: number;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(fn: () => void): void {
  unauthorizedHandler = fn;
}

export const http: AxiosInstance = axios.create({
  baseURL: commonConfig.apiBaseUrl,
  timeout: 15000,
  withCredentials: false,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const url = config.url || '';
  if (token && !url.includes('login') && !url.includes('applyAccount')) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !url.includes('login') && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const message =
      typeof error.response?.data === 'string' && error.response.data.trim()
        ? error.response.data
        : error.message || 'Network error';
    return Promise.reject(new ApiError(message, status, error.response?.data));
  },
);

export default http;
