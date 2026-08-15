import type { DashboardStats, HistoryResult, Settings, SystemStatus, Task, VideoMeta } from './types';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } }).error;
    throw new ApiError(err?.code ?? 'INTERNAL_ERROR', err?.message ?? '请求失败', res.status);
  }
  return data as T;
}

export interface HistoryParams {
  search?: string;
  platform?: string;
  status?: string;
  sort?: string;
  order?: string;
  page?: number;
  pageSize?: number;
}

export const api = {
  platforms: () => request<{ platforms: { id: string; name: string }[]; mode: string }>('/api/parse/platforms'),
  parse: (url: string) => request<VideoMeta>('/api/parse', { method: 'POST', body: JSON.stringify({ url }) }),
  createTask: (payload: { url: string; resolution?: string; format?: string; saveDir?: string; removeWatermark?: boolean; meta?: VideoMeta }) =>
    request<Task>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  listTasks: () => request<{ items: Task[] }>('/api/tasks'),
  getTask: (id: string) => request<Task>(`/api/tasks/${id}`),
  pauseTask: (id: string) => request<Task>(`/api/tasks/${id}/pause`, { method: 'POST' }),
  resumeTask: (id: string) => request<Task>(`/api/tasks/${id}/resume`, { method: 'POST' }),
  cancelTask: (id: string) => request<Task>(`/api/tasks/${id}/cancel`, { method: 'POST' }),
  retryTask: (id: string) => request<Task>(`/api/tasks/${id}/retry`, { method: 'POST' }),
  deleteTask: (id: string) => request<void>(`/api/tasks/${id}`, { method: 'DELETE' }),
  deleteTaskFile: (id: string) => request<Task>(`/api/tasks/${id}/file`, { method: 'DELETE' }),
  history: (params: HistoryParams = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    const query = qs.toString();
    return request<HistoryResult>(`/api/history${query ? `?${query}` : ''}`);
  },
  deleteHistory: (id: string) => request<void>(`/api/history/${id}`, { method: 'DELETE' }),
  clearHistory: () => request<void>('/api/history', { method: 'DELETE' }),
  dashboard: () => request<DashboardStats>('/api/stats'),
  getSettings: () => request<Settings>('/api/settings'),
  updateSettings: (patch: Partial<Settings>) =>
    request<Settings>('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  system: () => request<SystemStatus>('/api/settings/system'),
  openFolder: (path: string) => request<{ ok: boolean }>('/api/files/open', { method: 'POST', body: JSON.stringify({ path }) }),
};
