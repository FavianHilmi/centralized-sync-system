import { describe, expect, it, beforeEach } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { MasterMenusService } from '../src/master-menus/master-menus.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

interface MenuRow {
  id: number;
  uuid: string;
  menuCode: string;
  name: string;
  path: string | null;
  icon: string | null;
  deletedAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface LogRow {
  actionType: string;
  message: string;
  [k: string]: unknown;
}

function makePrisma(seed: { menus: MenuRow[]; logs: LogRow[] }) {
  const state = seed;
  let seq = 1000;

  const withExtras = (row: MenuRow) => ({
    ...row,
    batchItems: [] as any[],
  });

  const tx = {
    masterMenu: {
      findMany: async (args: any = {}) => {
        let rows = state.menus.slice();
        const where = args.where ?? {};
        if (where.deletedAt === null) rows = rows.filter((r) => !r.deletedAt);
        if (where.deletedAt && where.deletedAt.not !== undefined) rows = rows.filter((r) => r.deletedAt !== null);
        if (where.menuCode) rows = rows.filter((r) => r.menuCode === where.menuCode);
        if (where.uuid) {
          if (where.uuid.in) rows = rows.filter((r) => where.uuid.in.includes(r.uuid));
          else rows = rows.filter((r) => r.uuid === where.uuid);
        }
        rows.sort((a, b) => a.menuCode.localeCompare(b.menuCode));
        return rows.map(withExtras);
      },
      findUnique: async (args: any) => {
        const where = args.where ?? {};
        const row = state.menus.find((r) =>
          where.uuid ? r.uuid === where.uuid : where.menuCode ? r.menuCode === where.menuCode : false,
        );
        return row ? withExtras(row) : null;
      },
      update: async (args: any) => {
        const row = state.menus.find((r) => (args.where.id ? r.id === args.where.id : r.uuid === args.where.uuid));
        if (!row) throw new Error('menu tidak ditemukan');
        Object.assign(row, args.data, { updatedAt: new Date() });
        return withExtras(row);
      },
      create: async (args: any) => {
        const row: MenuRow = {
          id: ++seq,
          uuid: args.data.uuid ?? `uuid-${seq}`,
          menuCode: args.data.menuCode,
          name: args.data.name,
          path: args.data.path ?? null,
          icon: args.data.icon ?? null,
          deletedAt: args.data.deletedAt ?? null,
          createdBy: args.data.createdBy ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.menus.push(row);
        return withExtras(row);
      },
    },
    systemLog: {
      create: async (args: any) => {
        state.logs.push(args.data as LogRow);
        return args.data;
      },
    },
  };

  const prisma = {
    ...tx,
    $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx),
  };

  return { prisma: prisma as unknown as PrismaService, state };
}

function menu(over: Partial<MenuRow> & { menuCode: string; id: number; uuid: string; name: string }): MenuRow {
  return {
    path: null,
    icon: null,
    deletedAt: null,
    createdBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

const USER = '00000000-0000-0000-0000-000000000001';

describe('MasterMenusService - Catalog CRUD', () => {
  let ctx: ReturnType<typeof makePrisma>;
  let service: MasterMenusService;

  beforeEach(() => {
    const menus: MenuRow[] = [
      menu({ id: 1, uuid: 'u-1', menuCode: 'REG_PASIEN', name: 'Pendaftaran' }),
      menu({ id: 2, uuid: 'u-2', menuCode: 'RAWAT_INAP', name: 'Rawat Inap' }),
    ];
    ctx = makePrisma({ menus, logs: [] });
    service = new MasterMenusService(ctx.prisma);
  });

  it('findAll mengembalikan semua menu aktif terurut kode', async () => {
    const res = await service.findAll();
    expect(res).toHaveLength(2);
    expect(res[0].menuCode).toBe('RAWAT_INAP');
    expect(res[1].menuCode).toBe('REG_PASIEN');
  });

  it('findOne sukses jika ada, throw jika tidak ada', async () => {
    const res = await service.findOne('u-1');
    expect(res.menuCode).toBe('REG_PASIEN');
    await expect(service.findOne('u-unknown')).rejects.toThrow(NotFoundException);
  });

  it('create berhasil membuat menu katalog baru', async () => {
    const created = await service.create({ menuCode: 'KASIR', name: 'Pembayaran Kasir' }, USER);
    expect(created.menuCode).toBe('KASIR');
    expect(created.name).toBe('Pembayaran Kasir');
    expect(ctx.state.logs).toHaveLength(1);
  });

  it('create menolak menu_code yang duplikat', async () => {
    await expect(service.create({ menuCode: 'REG_PASIEN', name: 'Duplikat' }, USER)).rejects.toThrow(ConflictException);
  });

  it('update berhasil mengubah nama, path, dan icon', async () => {
    const updated = await service.update('u-1', { name: 'Registrasi Pasien Baru', path: '/reg-baru' }, USER);
    expect(updated.name).toBe('Registrasi Pasien Baru');
    expect(updated.path).toBe('/reg-baru');
  });

  it('deactivate menonaktifkan menu katalog', async () => {
    const res = await service.deactivate('u-1', USER);
    expect(res.deletedAt).not.toBeNull();
    const active = await service.findAll();
    expect(active).toHaveLength(1);
  });

  it('reactivate mengaktifkan kembali menu yang nonaktif', async () => {
    await service.deactivate('u-1', USER);
    const res = await service.reactivate('u-1', USER);
    expect(res.deletedAt).toBeNull();
  });

  it('bulkDeactivate dan bulkReactivate bekerja massal', async () => {
    const resDeact = await service.bulkDeactivate(['u-1', 'u-2'], USER);
    expect(resDeact.deactivated).toHaveLength(2);
    const resReact = await service.bulkReactivate(['u-1', 'u-2'], USER);
    expect(resReact.reactivated).toHaveLength(2);
  });
});
