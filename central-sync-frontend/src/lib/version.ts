/**
 * Utilitas pembanding SemVer pada Frontend Central.
 * Format yang didukung: "v1.2.0", "1.2.0", "v1.2", dll.
 */

export function parseVersion(v: string | null | undefined): [number, number, number] | null {
  if (!v) return null;
  const m = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(v);
  if (!m) return null;
  return [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)];
}

/**
 * Membandingkan versi a dan b.
 * Return:
 * -1 jika a < b (a lebih lama / downgrade)
 *  0 jika a === b (sama persis)
 *  1 jika a > b (a lebih baru / upgrade)
 *  null jika salah satu format tidak valid
 */
export function compareVersions(a: string | null | undefined, b: string | null | undefined): number | null {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}
