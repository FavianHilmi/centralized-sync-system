import { describe, expect, it } from 'vitest';
import { sortParentFirst } from '../src/common/sort-parent-first.js';

interface TestMenuItem {
  menu_code: string;
  parent_code?: string | null;
  name?: string;
  order_index?: number;
}

describe('sortParentFirst (Topological Sort Dependency Resolution)', () => {
  it('1. Mempertahankan urutan jika semua menu adalah Root (tanpa parent)', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'MENU_A', parent_code: null },
      { menu_code: 'MENU_B', parent_code: null },
      { menu_code: 'MENU_C', parent_code: null },
    ];

    const result = sortParentFirst(input);
    expect(result.map((m) => m.menu_code)).toEqual(['MENU_A', 'MENU_B', 'MENU_C']);
  });

  it('2. Mengurutkan Parent lebih dulu meskipun posisi Child berada di awal array (UPSERT)', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'CHILD_1', parent_code: 'ROOT_A' },
      { menu_code: 'ROOT_A', parent_code: null },
    ];

    const result = sortParentFirst(input);
    expect(result.map((m) => m.menu_code)).toEqual(['ROOT_A', 'CHILD_1']);
  });

  it('3. Menyelesaikan hierarki bertingkat 3 level (Root -> Child -> Grandchild) yang posisinya acak', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'GRANDCHILD_1', parent_code: 'CHILD_1' },
      { menu_code: 'ROOT_A', parent_code: null },
      { menu_code: 'CHILD_1', parent_code: 'ROOT_A' },
    ];

    const result = sortParentFirst(input);
    const codes = result.map((m) => m.menu_code);

    // Root harus sebelum Child, Child harus sebelum Grandchild
    expect(codes.indexOf('ROOT_A')).toBeLessThan(codes.indexOf('CHILD_1'));
    expect(codes.indexOf('CHILD_1')).toBeLessThan(codes.indexOf('GRANDCHILD_1'));
    expect(codes).toEqual(['ROOT_A', 'CHILD_1', 'GRANDCHILD_1']);
  });

  it('4. Menangani multi-tree independen dengan anak masing-masing secara benar', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'CHILD_B2', parent_code: 'ROOT_B' },
      { menu_code: 'CHILD_A1', parent_code: 'ROOT_A' },
      { menu_code: 'ROOT_B', parent_code: null },
      { menu_code: 'ROOT_A', parent_code: null },
      { menu_code: 'CHILD_B1', parent_code: 'ROOT_B' },
    ];

    const result = sortParentFirst(input);
    const codes = result.map((m) => m.menu_code);

    // ROOT_A harus sebelum CHILD_A1
    expect(codes.indexOf('ROOT_A')).toBeLessThan(codes.indexOf('CHILD_A1'));
    // ROOT_B harus sebelum CHILD_B1 dan CHILD_B2
    expect(codes.indexOf('ROOT_B')).toBeLessThan(codes.indexOf('CHILD_B1'));
    expect(codes.indexOf('ROOT_B')).toBeLessThan(codes.indexOf('CHILD_B2'));
  });

  it('5. Menangani menu yang parent_code-nya menunjuk ke luar batch (sudah ada di DB lokal)', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'NEW_CHILD', parent_code: 'EXISTING_DB_PARENT' },
      { menu_code: 'OTHER_ROOT', parent_code: null },
    ];

    // Karena EXISTING_DB_PARENT tidak ada di array batch, NEW_CHILD tetap diproses
    const result = sortParentFirst(input);
    expect(result.map((m) => m.menu_code)).toEqual(['NEW_CHILD', 'OTHER_ROOT']);
  });

  it('6. Mendeteksi dan melempar error pada siklus 2 arah langsung (A -> B -> A)', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'MENU_A', parent_code: 'MENU_B' },
      { menu_code: 'MENU_B', parent_code: 'MENU_A' },
    ];

    expect(() => sortParentFirst(input)).toThrow(/parent_code melingkar/i);
  });

  it('7. Mendeteksi dan melempar error pada siklus 3 arah bertingkat (A -> B -> C -> A)', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'MENU_A', parent_code: 'MENU_C' },
      { menu_code: 'MENU_B', parent_code: 'MENU_A' },
      { menu_code: 'MENU_C', parent_code: 'MENU_B' },
    ];

    expect(() => sortParentFirst(input)).toThrow(/parent_code melingkar/i);
  });

  it('8. Mendeteksi self-referencing (A -> A)', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'MENU_SELF', parent_code: 'MENU_SELF' },
    ];

    expect(() => sortParentFirst(input)).toThrow(/parent_code melingkar/i);
  });

  it('9. Memastikan pembalikan (.reverse()) menghasilkan urutan Child-First untuk aksi DELETE', () => {
    const input: TestMenuItem[] = [
      { menu_code: 'GRANDCHILD_1', parent_code: 'CHILD_1' },
      { menu_code: 'CHILD_1', parent_code: 'ROOT_A' },
      { menu_code: 'ROOT_A', parent_code: null },
    ];

    // Logika di ProcessorService untuk DELETE:
    const deleteOrder = sortParentFirst(input).reverse();
    const deleteCodes = deleteOrder.map((m) => m.menu_code);

    // Saat DELETE, Grandchild harus dihapus sebelum Child, dan Child sebelum Root
    expect(deleteCodes.indexOf('GRANDCHILD_1')).toBeLessThan(deleteCodes.indexOf('CHILD_1'));
    expect(deleteCodes.indexOf('CHILD_1')).toBeLessThan(deleteCodes.indexOf('ROOT_A'));
    expect(deleteCodes).toEqual(['GRANDCHILD_1', 'CHILD_1', 'ROOT_A']);
  });
});
