import { describe, expect, it } from 'vitest';
import { compareVersions, isDowngrade, isValidVersion, parseVersion } from '../src/common/version.util.js';

describe('parseVersion', () => {
  it('mengambil major.minor.patch', () => {
    expect(parseVersion('v1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion('1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion('v1.2')).toEqual([1, 2, 0]);
    expect(parseVersion('v1')).toEqual([1, 0, 0]);
  });

  it('mengembalikan null untuk format tidak valid', () => {
    expect(parseVersion('')).toBeNull();
    expect(parseVersion('latest')).toBeNull();
    expect(parseVersion('vNext')).toBeNull();
  });
});

describe('compareVersions', () => {
  it('membandingkan dengan benar', () => {
    expect(compareVersions('v1.0.1', 'v1.0.0')).toBe(1);
    expect(compareVersions('v1.0.0', 'v1.0.1')).toBe(-1);
    expect(compareVersions('v1.0.4', 'v1.0.4')).toBe(0);
    expect(compareVersions('v1.1.0', 'v1.0.9')).toBe(1);
    expect(compareVersions('v2.0.0', 'v1.9.9')).toBe(1);
  });

  it('null kalau salah satu tidak bisa diparse', () => {
    expect(compareVersions('latest', 'v1.0.0')).toBeNull();
    expect(compareVersions('v1.0.0', 'latest')).toBeNull();
  });
});

describe('isDowngrade (guard)', () => {
  it('true hanya kalau versi masuk lebih lama', () => {
    expect(isDowngrade('v1.0.3', 'v1.0.4')).toBe(true);
    expect(isDowngrade('v1.0.9', 'v1.0.10')).toBe(true);
  });

  it('false kalau versi sama atau lebih baru', () => {
    expect(isDowngrade('v1.0.4', 'v1.0.4')).toBe(false);
    expect(isDowngrade('v1.0.5', 'v1.0.4')).toBe(false);
  });

  it('fail-open: tidak bisa dibandingkan dianggap bukan downgrade', () => {
    expect(isDowngrade('v1.0.3', 'latest')).toBe(false);
    expect(isDowngrade('latest', 'v1.0.3')).toBe(false);
  });
});

describe('isValidVersion', () => {
  it('menerima format vX.Y.Z', () => {
    expect(isValidVersion('v1.0.0')).toBe(true);
    expect(isValidVersion('1.0.0')).toBe(true);
    expect(isValidVersion('v1.0.10')).toBe(true);
  });

  it('menolak format lain', () => {
    expect(isValidVersion('latest')).toBe(false);
    expect(isValidVersion('v1.0')).toBe(false);
    expect(isValidVersion('')).toBe(false);
  });
});
