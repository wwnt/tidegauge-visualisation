import axios, { AxiosError, type AxiosInstance } from 'axios';
import commonConfig from '@/config/common';
import type { ProblemDetail } from '@/types/api';

export class ApiError extends Error {
  status?: number;
  code?: string;
  detail?: string;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown, code?: string, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.data = data;
  }
}

export function extractProblemDetail(data: unknown): ProblemDetail | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }
  const obj = data as Record<string, unknown>;
  const detail = typeof obj.detail === 'string' && obj.detail.trim() ? obj.detail.trim() : undefined;
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : undefined;
  const code = typeof obj.code === 'string' && obj.code.trim() ? obj.code.trim() : undefined;
  const status = typeof obj.status === 'number' ? obj.status : undefined;
  if (!detail && !title && !code) {
    return null;
  }
  return {
    type: typeof obj.type === 'string' ? obj.type : undefined,
    title,
    status,
    detail,
    code,
  };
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

export function isPublicEndpointUrl(url: string): boolean {
  return (
    url.includes('auth/login') ||
    url.includes('auth/register') ||
    url.includes('stations/public')
  );
}

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const url = config.url || '';
  if (token && !isPublicEndpointUrl(url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !isPublicEndpointUrl(url) && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const rawData = error.response?.data;
    const problem = extractProblemDetail(rawData);
    const message =
      problem?.detail ||
      problem?.title ||
      (typeof rawData === 'string' && rawData.trim() ? rawData.trim() : '') ||
      error.message ||
      'Network error';
    return Promise.reject(new ApiError(message, status, rawData, problem?.code, problem?.detail));
  },
);

export default http;
