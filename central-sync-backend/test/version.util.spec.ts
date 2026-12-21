import { describe, expect, it } from 'vitest';
import {
  bumpSemVer,
  compareVersions,
  parseVersion,
} from '../src/common/version.util.js';

describe('Version Util (Central Backend SemVer Engine)', () => {
  describe('parseVersion', () => {
    it('mengurai versi standar dan berawalan v', () => {
      expect(parseVersion('v1.2.3')).toEqual([1, 2, 3]);
      expect(parseVersion('1.2.3')).toEqual([1, 2, 3]);
      expect(parseVersion('v2.0')).toEqual([2, 0, 0]);
      expect(parseVersion('10')).toEqual([10, 0, 0]);
    });

    it('mengembalikan null untuk format yang sama sekali tidak valid', () => {
      expect(parseVersion('')).toBeNull();
      expect(parseVersion('abc')).toBeNull();
    });
  });

  describe('compareVersions', () => {
    it('membandingkan versi mayor, minor, dan patch dengan akurat', () => {
      expect(compareVersions('v1.0.0', 'v1.0.1')).toBe(-1);
      expect(compareVersions('v1.2.0', 'v1.1.9')).toBe(1);
      expect(compareVersions('v2.0.0', 'v1.9.9')).toBe(1);
      expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
    });

    it('mengembalikan null jika salah satu versi tidak valid', () => {
      expect(compareVersions('invalid', 'v1.0.0')).toBeNull();
    });
  });

  describe('bumpSemVer', () => {
    it('menaikkan versi PATCH (v1.0.0 -> v1.0.1)', () => {
      expect(bumpSemVer('v1.0.0', 'PATCH')).toBe('v1.0.1');
      expect(bumpSemVer('1.2.5', 'PATCH')).toBe('v1.2.6');
    });

    it('menaikkan versi MINOR dan mereset patch (v1.0.5 -> v1.1.0)', () => {
      expect(bumpSemVer('v1.0.5', 'MINOR')).toBe('v1.1.0');
      expect(bumpSemVer('v1.9.2', 'MINOR')).toBe('v1.10.0');
    });

    it('menaikkan versi MAJOR dan mereset minor serta patch (v1.5.8 -> v2.0.0)', () => {
      expect(bumpSemVer('v1.5.8', 'MAJOR')).toBe('v2.0.0');
      expect(bumpSemVer('v2.1.0', 'MAJOR')).toBe('v3.0.0');
    });

    it('fallback ke v1.0.0 jika input kosong atau tidak valid', () => {
      expect(bumpSemVer('', 'PATCH')).toBe('v1.0.0');
      expect(bumpSemVer('unknown', 'MINOR')).toBe('v1.0.0');
    });
  });
});
