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

export type VersionBumpType = 'PATCH' | 'MINOR' | 'MAJOR';

/**
 * Menaikkan versi berdasarkan SemVer standar (vMAJOR.MINOR.PATCH):
 * - PATCH: v1.0.6 -> v1.0.7
 * - MINOR: v1.0.6 -> v1.1.0
 * - MAJOR: v1.0.6 -> v2.0.0
 */
export function bumpSemVer(v: string, type: VersionBumpType = 'PATCH'): string {
  const parsed = parseVersion(v);
  if (!parsed) {
    return 'v1.0.0';
  }
  let [major, minor, patch] = parsed;

  // Pastikan minimum major adalah 1 untuk production baseline
  if (major === 0 && type !== 'PATCH') {
    major = 1;
    minor = 0;
    patch = 0;
  } else {
    switch (type) {
      case 'MAJOR':
        major += 1;
        minor = 0;
        patch = 0;
        break;
      case 'MINOR':
        minor += 1;
        patch = 0;
        break;
      case 'PATCH':
      default:
        patch += 1;
        break;
    }
  }

  return `v${major}.${minor}.${patch}`;
}
