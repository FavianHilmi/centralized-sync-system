/**
 * Sanitasi pesan error/log agar tidak membocorkan path absolut server,
 * cuplikan kode, atau nama constraint DB ke UI.
 *
 * Dipakai di processor agent (EXECUTE_FAILED) dan sync-worker (dispatch error)
 * sebelum menulis ke system_logs / mengirim callback ke central.
 */

const WINDOWS_ABS_PATH = /[A-Za-z]:\\[^\s"']+/g;
const UNIX_ABS_PATH = /\/(?:home|root|usr|opt|var|tmp|app|srv|data|etc)\/[^\s"']+/g;
const CODE_SNIPPET = /at\s+\S+\s*\(\S+:\d+:\d+\)/g;
const SQL_CONSTRAINT = /(?:constraint|violates|foreign key|primary key|unique|NOT NULL|check constraint)\s*"?[A-Za-z0-9_]+"?/gi;
const STACK_TRACE = /Error:\s*\n\s*at\s.*/gs;

export function sanitizeMessage(raw: string, maxLen = 500): string {
  if (!raw) return '';

  let msg = raw;

  // Strip stack trace (file:line:col)
  msg = msg.replace(STACK_TRACE, '');
  msg = msg.replace(CODE_SNIPPET, '');

  // Redact absolute paths
  msg = msg.replace(WINDOWS_ABS_PATH, '[path]');
  msg = msg.replace(UNIX_ABS_PATH, '[path]');

  // Redact SQL constraint / DB internals
  msg = msg.replace(SQL_CONSTRAINT, (m) => {
    // Keep the constraint type but drop the name
    if (/foreign key/i.test(m)) return 'foreign key constraint';
    if (/unique/i.test(m)) return 'unique constraint';
    if (/primary key/i.test(m)) return 'primary key constraint';
    if (/not null/i.test(m)) return 'not null constraint';
    if (/check constraint/i.test(m)) return 'check constraint';
    return 'constraint';
  });

  // Collapse whitespace
  msg = msg.replace(/\s+/g, ' ').trim();

  // Truncate
  if (msg.length > maxLen) {
    msg = msg.slice(0, maxLen) + '...';
  }

  return msg;
}

/**
 * Label ramah (user-friendly) untuk log_entity.
 * Digunakan UI untuk menampilkan nama entitas yang mudah dipahami.
 */
export const FRIENDLY_ENTITY: Record<string, string> = {
  SYNC_BATCH: 'Batch Distribusi',
  MASTER_MENU: 'Menu Master',
  MENU_PRESET: 'Preset Menu',
  HOSPITAL: 'Rumah Sakit',
  SYSTEM_LOG: 'Log Sistem',
  LOCAL_INBOX: 'Inbox Lokal RS',
  USER: 'Pengguna',
};

/**
 * Label ramah untuk action_type.
 */
export const FRIENDLY_ACTION: Record<string, string> = {
  // Menu
  MENU_CREATED: 'Menu dibuat',
  MENU_UPDATED: 'Menu diperbarui',
  MENU_DEACTIVATED: 'Menu dinonaktifkan',
  MENU_REACTIVATED: 'Menu diaktifkan kembali',
  MENU_ROLLBACK: 'Versi menu dikembalikan',
  MENU_BULK_DEACTIVATED: 'Menu dinonaktifkan (massal)',
  MENU_BULK_REACTIVATED: 'Menu diaktifkan kembali (massal)',
  // Batch
  BATCH_CREATED: 'Batch dibuat',
  BATCH_DISPATCHED: 'Batch dikirim',
  EXECUTE_SUCCESS: 'Eksekusi berhasil',
  EXECUTE_FAILED: 'Eksekusi gagal',
  DOWNGRADE_SKIPPED: 'Versi lebih rendah dilewati',
  VERSION_UNPARSEABLE: 'Versi lokal tidak terbaca',
  RETRY_TRIGGERED: 'Percobaan ulang',
  PRESET_MENU_RETIRED: 'Menu preset dinonaktifkan',
  // Preset
  PRESET_CREATED: 'Preset dibuat',
  PRESET_UPDATED: 'Preset diperbarui',
  PRESET_ARCHIVED: 'Preset diarsipkan',
  PRESET_UPGRADED: 'Versi preset dinaikkan',
  // Hospital
  HOSPITAL_CREATED: 'RS ditambahkan',
  HOSPITAL_UPDATED: 'RS diperbarui',
  HOSPITAL_HEARTBEAT: 'Heartbeat RS',
  // Auth
  LOGIN_SUCCESS: 'Login berhasil',
  LOGIN_FAILED: 'Login gagal',
  // System
  SYSTEM_START: 'Sistem dimulai',
  SYSTEM_ERROR: 'Kesalahan sistem',
};

export function friendlyEntity(entity: string): string {
  return FRIENDLY_ENTITY[entity] ?? entity;
}

export function friendlyAction(action: string): string {
  return FRIENDLY_ACTION[action] ?? action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}