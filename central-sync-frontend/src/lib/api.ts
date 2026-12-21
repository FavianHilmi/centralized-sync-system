import {
  BatchDetail,
  BatchItemRow,
  BatchListItem,
  BatchPayload,
  BatchRetryResult,
  Hospital,
  Job,
  Menu,
  MenuBulkDeactivateResult,
  MenuBulkReactivateResult,
  MenuVersion,
  Paginated,
  Preset,
  PresetDetail,
  SystemLog,
  SystemLogActions,
  SystemLogQuery,
} from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (res.status === 401) {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      document.cookie = 'central_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;';
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
  }

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    const message = errorBody.message || res.statusText || 'Terjadi kesalahan pada server';
    throw new ApiError(res.status, Array.isArray(message) ? message.join(', ') : message, errorBody);
  }

  return res.json();
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const qs = (params: Record<string, unknown>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (!entries.length) return '';
  return '?' + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
};

export interface MenuInput {
  menuCode?: string;
  name?: string;
  path?: string | null;
  icon?: string | null;
}

export interface HospitalInput {
  hospitalCode?: string;
  hospitalName?: string;
  region?: string;
  appVersion?: string;
  agentApiUrl?: string;
  apiKey?: string;
}

export interface BatchInput {
  presetUuid: string;
  versionTag?: string;
  targetVerNum?: number;
  minAppVersion?: string;
  hospitalScope: 'ALL' | 'SELECTIVE';
  hospitalUuids?: string[];
  menuScope?: 'ALL' | 'SELECTIVE';
  menuUuids?: string[];
}

export interface PresetItemInput {
  menuUuid: string;
  parentCode?: string | null;
  orderIndex?: number;
}

export interface PresetInput {
  presetName?: string;
  version?: string;
  description?: string;
  menuUuids?: string[];
  items?: PresetItemInput[];
  isActive?: boolean;
}

export const api = {
  auth: {
    login: async (body: { email: string; password: string }) => {
      const res = await request<{ user: { id: number; uuid: string; name: string; email: string; role: string }; token?: string }>(
        '/auth/login',
        json('POST', body),
      );
      if (typeof window !== 'undefined' && res.token) {
        localStorage.setItem('token', res.token);
        document.cookie = `central_session=${res.token}; path=/; max-age=${12 * 3600}; SameSite=Lax`;
      }
      return res;
    },
    logout: async () => {
      try {
        await request<void>('/auth/logout', { method: 'POST' });
      } finally {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          document.cookie = 'central_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;';
        }
      }
    },
    me: () => request<{ id: number; uuid: string; name: string; email: string; role: string }>('/auth/me'),
  },
  menus: {
    list: (opts?: { includeInactive?: boolean }) =>
      request<Menu[]>(`/master-menus${opts?.includeInactive ? '?includeInactive=true' : ''}`),
    versions: (uuid: string) => request<MenuVersion[]>(`/master-menus/${uuid}/versions`),
    create: (body: MenuInput) => request<Menu>('/master-menus', json('POST', body)),
    update: (uuid: string, body: MenuInput) => request<Menu>(`/master-menus/${uuid}`, json('PATCH', body)),
    /** Soft delete: menu dinonaktifkan, bukan dihapus. */
    deactivate: (uuid: string) => request<Menu>(`/master-menus/${uuid}`, { method: 'DELETE' }),
    /** Aktifkan kembali menu yang dinonaktifkan. */
    reactivate: (uuid: string) => request<Menu>(`/master-menus/${uuid}/reactivate`, { method: 'POST' }),
    bulkDeactivate: (uuids: string[]) =>
      request<MenuBulkDeactivateResult>('/master-menus/bulk-deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuids }),
      }),
    bulkReactivate: (uuids: string[]) =>
      request<MenuBulkReactivateResult>('/master-menus/bulk-reactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuids }),
      }),
  },
  hospitals: {
    list: () => request<Hospital[]>('/hospitals'),
    getMenus: (uuid: string) =>
      request<{
        source: 'LIVE' | 'FALLBACK';
        offlineReason?: string;
        hospital: {
          uuid: string;
          hospitalCode: string;
          hospitalName: string;
          connectionStatus: string;
          appVersion: string;
          agentApiUrl: string;
          lastHeartbeatAt?: string;
        };
        batchInfo?: {
          batchCode: string;
          versionTag: string;
          presetName?: string | null;
          completedAt?: string;
        } | null;
        totalCount: number;
        menus: Array<{
          id: number;
          uuid: string;
          menuCode: string;
          name: string;
          path: string | null;
          parentCode: string | null;
          orderIndex: number;
          versionPatch: string;
          updatedAt?: string | null;
        }>;
        fetchedAt: string;
      }>(`/hospitals/${uuid}/menus`),
    create: (body: HospitalInput) => request<Hospital>('/hospitals', json('POST', body)),
    update: (uuid: string, body: HospitalInput) => request<Hospital>(`/hospitals/${uuid}`, json('PATCH', body)),
  },
  batches: {
    list: () => request<BatchListItem[]>('/sync-batches'),
    get: (uuid: string) => request<BatchDetail>(`/sync-batches/${uuid}`),
    jobs: (uuid: string, q: { status?: string; page?: number; limit?: number }) =>
      request<Paginated<Job>>(`/sync-batches/${uuid}/jobs${qs(q)}`),
    items: (uuid: string) => request<BatchItemRow[]>(`/sync-batches/${uuid}/items`),
    payload: (uuid: string) => request<BatchPayload>(`/sync-batches/${uuid}/payload`),
    create: (body: BatchInput) => request<{ uuid: string; batchCode: string }>('/sync-batches', json('POST', body)),
    retry: (uuid: string, includeIncompatible = false) =>
      request<BatchRetryResult>(`/sync-batches/${uuid}/retry${includeIncompatible ? '?includeIncompatible=true' : ''}`, { method: 'POST' }),
    retryJob: (batchUuid: string, jobUuid: string, force = false) =>
      request<{ success: boolean; jobUuid: string; hospitalCode: string; status: string }>(
        `/sync-batches/${batchUuid}/jobs/${jobUuid}/retry${force ? '?force=true' : ''}`,
        { method: 'POST' },
      ),
  },
  systemLogs: {
    list: (query: SystemLogQuery = {}) => request<Paginated<SystemLog>>(`/system-logs${qs({ ...query })}`),
    actions: () => request<SystemLogActions>('/system-logs/actions'),
  },
  presets: {
    list: () => request<Preset[]>('/presets'),
    get: (uuid: string) => request<PresetDetail>(`/presets/${uuid}`),
    previewNextVersion: (uuid?: string) =>
      request<{
        sourceVersion: string;
        highestVersion: string;
        nextPatch: string;
        nextMinor: string;
        nextMajor: string;
      }>(uuid ? `/presets/${uuid}/next-version` : '/presets/next-version'),
    create: (body: PresetInput) => request<Preset>('/presets', json('POST', body)),
    update: (uuid: string, body: PresetInput) => request<Preset>(`/presets/${uuid}`, json('PATCH', body)),
    clone: (
      uuid: string,
      body: {
        presetName: string;
        description?: string;
        bumpType?: 'PATCH' | 'MINOR' | 'MAJOR';
        version?: string;
        items?: PresetItemInput[];
      },
    ) => request<Preset>(`/presets/${uuid}/clone`, json('POST', body)),
    archive: (uuid: string) => request<{ archived: boolean }>(`/presets/${uuid}`, { method: 'DELETE' }),
  },
};
