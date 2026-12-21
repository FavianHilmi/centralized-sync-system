import { describe, expect, it, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PresetsService } from '../src/presets/presets.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

interface MenuFake {
  id: number;
  uuid: string;
  menuCode: string;
  name: string;
  path: string | null;
  icon: string | null;
  deletedAt: Date | null;
}

interface ItemFake {
  presetId: number;
  menuId: number;
  parentCode: string | null;
  orderIndex: number;
}

interface PresetFake {
  id: number;
  uuid: string;
  presetName: string;
  version: string;
  description: string | null;
  basedOnPresetId?: number | null;
  isActive: boolean;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function makePrisma() {
  const state = {
    menus: [
      { id: 1, uuid: 'u-a', menuCode: 'A', name: 'Menu A', path: '/a', icon: null, deletedAt: null },
      { id: 2, uuid: 'u-b', menuCode: 'B', name: 'Menu B', path: '/b', icon: null, deletedAt: null },
      { id: 3, uuid: 'u-c', menuCode: 'C', name: 'Menu C', path: '/c', icon: null, deletedAt: null },
    ] as MenuFake[],
    presets: [
      {
        id: 1, uuid: 'p-1', presetName: 'Paket Standard', version: '1.0.0', description: null, isActive: true,
        createdBy: null, createdAt: new Date(), updatedAt: new Date(),
      },
    ] as PresetFake[],
    items: [
      { presetId: 1, menuId: 1, parentCode: null, orderIndex: 0 },
    ] as ItemFake[],
  };

  const prisma = {
    masterMenu: {
      findMany: vi.fn(async (args: any) => {
        const inList: string[] = args?.where?.uuid?.in ?? [];
        return state.menus.filter((m) => inList.includes(m.uuid));
      }),
    },
    menuPreset: {
      findMany: vi.fn(async () => {
        return state.presets.map((p) => ({
          ...p,
          _count: { items: state.items.filter((i) => i.presetId === p.id).length, batches: 0 },
          batches: [],
        }));
      }),
      findUnique: vi.fn(async (args: any) => {
        const p = state.presets.find((x) => x.uuid === args.where.uuid);
        if (!p) return null;
        const items = state.items
          .filter((i) => i.presetId === p.id)
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((i) => ({
            ...i,
            menu: state.menus.find((m) => m.id === i.menuId)!,
          }));
        return {
          ...p,
          _count: { batches: 0 },
          items,
        };
      }),
      create: vi.fn(async (args: any) => {
        const p: PresetFake = {
          id: 99,
          uuid: 'p-new',
          version: args.data.version || '1.0.0',
          createdAt: new Date(),
          updatedAt: new Date(),
          isActive: true,
          createdBy: null,
          ...args.data,
        };
        state.presets.push(p);
        return p;
      }),
      update: vi.fn(async (args: any) => {
        const p = state.presets.find((x) => x.id === args.where.id);
        if (!p) throw new Error('preset tidak ditemukan');
        Object.assign(p, args.data);
        return p;
      }),
    },
    presetMenuItem: {
      findMany: vi.fn(async (args: any) => state.items.filter((i) => i.presetId === args.where.presetId)),
      createMany: vi.fn(async (args: any) => {
        state.items.push(...args.data);
        return { count: args.data.length };
      }),
      deleteMany: vi.fn(async (args: any) => {
        state.items = state.items.filter((i) => i.presetId !== args.where.presetId);
        return { count: 0 };
      }),
    },
    $transaction: vi.fn(async (cb: (t: any) => unknown) => cb(prisma)),
  };

  return { prisma: prisma as unknown as PrismaService, state };
}

describe('PresetsService - Versioning & Hierarchy in Preset', () => {
  let ctx: ReturnType<typeof makePrisma>;
  let service: PresetsService;

  beforeEach(() => {
    ctx = makePrisma();
    service = new PresetsService(ctx.prisma);
  });

  it('create membuat preset pertama dengan versi awal 1.0.0 dan item berurutan', async () => {
    ctx.state.presets = [];
    const res = await service.create({ presetName: 'Baru', menuUuids: ['u-a', 'u-b'] }, 'user-1');
    expect(res.version).toBe('1.0.0');

    const items = ctx.state.items.filter((i) => i.presetId === 99);
    expect(items.map((i) => i.orderIndex)).toEqual([0, 1]);
  });

  it('create preset berikutnya otomatis menaikkan MINOR dari versi tertinggi global', async () => {
    // state.presets memiliki versi '1.0.0'
    const res = await service.create({ presetName: 'Baru Kedua', menuUuids: ['u-a', 'u-b'] }, 'user-1');
    expect(res.version).toBe('v1.1.0');
  });

  it('findOne menampilkan daftar item dengan nama dari katalog dan parentCode/orderIndex dari preset', async () => {
    const res = await service.findOne('p-1');
    expect(res.version).toBe('1.0.0');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].name).toBe('Menu A');
    expect(res.items[0].orderIndex).toBe(0);
  });

  it('clone menduplikasi preset dan menaikkan SemVer', async () => {
    const clonedPatch = await service.clone('p-1', { presetName: 'Paket Revision', bumpType: 'PATCH' }, 'user-1');
    expect(clonedPatch.version).toBe('v1.0.1');

    const clonedMinor = await service.clone('p-1', { presetName: 'Paket Minor', bumpType: 'MINOR' }, 'user-1');
    expect(clonedMinor.version).toBe('v1.1.0');
  });

  it('update memperbarui preset saat belum terkunci', async () => {
    const res = await service.update('p-1', { presetName: 'Nama Baru' });
    expect(res.presetName).toBe('Nama Baru');
  });
});
