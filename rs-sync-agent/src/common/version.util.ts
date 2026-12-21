/**
 * Perbandingan versi menu (semver sederhana "vX.Y.Z").
 *
 * Mirip `central-sync-backend/src/common/version.util.ts` — backend dan agent
 * adalah repo terpisah, jadi helper ini diduplikasi (bukan shared package).
 */

/** Ambil major.minor.patch dari string seperti "v1.2.0", "1.2", "app-1.2.3". */
export function parseVersion(v: string): [number, number, number] | null {
  const m = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(v ?? '');
  if (!m) return null;
  return [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)];
}

/** -1 jika a < b, 0 sama, 1 jika a > b, null jika format tidak valid. */
export function compareVersions(a: string, b: string): number | null {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

/**
 * Guard downgrade: true kalau versi yang masuk lebih lama dari versi yang sudah ada.
 * Dipakai agent supaya retry batch lama tidak menimpa menu yang sudah lebih baru.
 * `null` (tidak bisa dibandingkan) dianggap "tidak downgrade" -> fail-open.
 */
export function isDowngrade(incoming: string, existing: string): boolean {
  const cmp = compareVersions(incoming, existing);
  return cmp !== null && cmp < 0;
}

/** Format versi yang dipakai central: v1.0.0 (lihat bumpPatch di backend). */
export const VERSION_PATTERN = /^v?\d+\.\d+\.\d+/;

export function isValidVersion(v: string): boolean {
  return VERSION_PATTERN.test(v ?? '');
}
