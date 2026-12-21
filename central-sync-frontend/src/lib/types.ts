export type JobStatus = 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'INCOMPATIBLE';

export type JobSummary = Partial<Record<JobStatus, number>>;

export interface MenuVersion {
  id: number;
  menuId: number;
  versionPatch: string;
  name: string;
  path: string | null;
  parentCode: string | null;
  orderIndex: number;
  changeNote: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface Menu {
  id: number;
  uuid: string;
  menuCode: string;
  name: string;
  path: string | null;
  icon?: string | null;
  parentCode?: string | null;
  /** Soft delete: null = aktif, terisi = menu dihapus. */
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  currentVersion?: {
    name: string;
    path: string | null;
    versionPatch?: string;
    parentCode?: string | null;
    orderIndex?: number;
  } | null;
  distribution?: {
    distributedHospitalCount: number;
    isDistributed: boolean;
  };
}

/** Menu yang tidak bisa diproses pada aksi massal, beserta alasannya. */
export interface MenuSkipped {
  uuid: string;
  menuCode: string;
  reason: string;
}

export interface MenuBulkDeactivateResult {
  deactivated: Menu[];
  skipped: MenuSkipped[];
}

export interface MenuBulkReactivateResult {
  reactivated: Menu[];
  skipped: MenuSkipped[];
}

export interface Hospital {
  id: number;
  uuid: string;
  hospitalCode: string;
  hospitalName: string;
  region: string | null;
  appVersion: string;
  agentApiUrl: string;
  connectionStatus: 'ONLINE' | 'OFFLINE' | 'UNKNOWN';
  lastHeartbeatAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastAppliedBatch?: {
    batchCode: string;
    versionTag: string;
    presetName: string | null;
    completedAt: string | null;
  } | null;
}

export interface BatchListItem {
  id: number;
  uuid: string;
  batchCode: string;
  versionTag: string;
  targetVerNum: number;
  minAppVersion: string;
  menuScope: 'ALL' | 'SELECTIVE';
  hospitalScope: 'ALL' | 'SELECTIVE';
  createdAt: string;
  preset?: {
    presetName: string;
    version: string;
  } | null;
  jobSummary: JobSummary;
  totalJobs?: number;
  jobCounts?: Record<JobStatus, number>;
}

export interface BatchDetail extends BatchListItem {
  presetId: number | null;
  createdBy: string | null;
  _count: { items: number; jobs: number };
}

/** Hasil "kirim ulang" sebuah batch. */
export interface BatchRetryResult {
  retried: number;
  byStatus: { FAILED: number; PENDING: number; INCOMPATIBLE: number };
}

export interface Job {
  id: number;
  uuid: string;
  batchId: number;
  hospitalId: number;
  status: JobStatus;
  retryCount: number;
  nextRetryAt: string | null;
  lastHttpStatus: number | null;
  errorMessage: string | null;
  lockedAt: string | null;
  dispatchedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  hospital: {
    uuid: string;
    hospitalCode: string;
    hospitalName: string;
    appVersion: string;
    connectionStatus: string;
  };
}

export interface Paginated<T> {
  total: number;
  page: number;
  limit: number;
  data: T[];
}

/** Jejak audit dari `system_logs` (FO-5). */
export interface SystemLog {
  id: number;
  uuid: string;
  logEntity: string;
  entityId: string;
  hospitalCode: string | null;
  actionType: string;
  actorType: string;
  actorIdentifier: string | null;
  payloadBefore: unknown | null;
  payloadAfter: unknown | null;
  message: string | null;
  createdAt: string;
}

export interface SystemLogQuery {
  entity?: string;
  action?: string;
  hospitalCode?: string;
  actorType?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface SystemLogActions {
  entities: string[];
  actions: string[];
}

export interface BatchItemRow {
  menuUuid: string;
  menuCode: string;
  name: string;
  icon?: string | null;
  parentCode?: string | null;
  actionType: string;
  versionPatch: string;
}

export interface BatchPayload {
  batchCode: string;
  versionTag: string;
  payloadJson: unknown;
}

export interface Preset {
  id: number;
  uuid: string;
  presetName: string;
  version: string;
  description: string | null;
  basedOnPresetId?: number | null;
  isActive: boolean;
  isLocked?: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  distribution?: {
    distributedHospitalCount: number;
    isDistributed: boolean;
  };
}

export interface PresetItem {
  menuUuid: string;
  menuCode: string;
  name: string;
  path?: string | null;
  icon?: string | null;
  parentCode: string | null;
  orderIndex: number;
  menuActive: boolean;
}

export interface PresetDetail extends Omit<Preset, 'itemCount'> {
  items: PresetItem[];
}
