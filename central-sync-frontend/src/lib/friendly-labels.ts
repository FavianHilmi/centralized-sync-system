/** Label ramah (user-friendly) untuk log_entity dan action_type. */

export const FRIENDLY_ENTITY: Record<string, string> = {
  SYNC_BATCH: 'Batch Distribusi',
  MASTER_MENU: 'Menu Master',
  MENU_PRESET: 'Preset Menu',
  HOSPITAL: 'Rumah Sakit',
  SYSTEM_LOG: 'Log Sistem',
  LOCAL_INBOX: 'Inbox Lokal RS',
  USER: 'Pengguna',
};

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