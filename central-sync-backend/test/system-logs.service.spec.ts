import { describe, expect, it, beforeEach, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { SystemLogsService } from '../src/system-logs/system-logs.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

function makePrisma(total = 7) {
  const calls: { count?: any; findMany?: any[] } = { findMany: [] };
  const rows = Array.from({ length: 3 }, (_, i) => ({
    id: i + 1,
    uuid: `log-${i + 1}`,
    logEntity: 'SYNC_BATCH',
    entityId: 'b-1',
    hospitalCode: null,
    actionType: 'BATCH_CREATED',
    actorType: 'USER',
    actorIdentifier: 'u-1',
    payloadBefore: null,
    payloadAfter: null,
    message: 'dibuat',
    createdAt: new Date('2026-10-22T10:00:00Z'),
  }));

  const prisma = {
    systemLog: {
      count: vi.fn(async () => total),
      findMany: vi.fn(async (args: any) => {
        calls.findMany!.push(args);
        //pemanggilan distinct (select tanpa orderBy createdAt) -> array nilai unik
        if (args.distinct) {
          const field = args.distinct[0];
          return [field === 'logEntity' ? { logEntity: 'SYNC_BATCH' } : { actionType: 'BATCH_CREATED' }];
        }
        return rows;
      }),
    },
    $transaction: vi.fn(async (ops: any[]) => Promise.all(ops)),
  };

  return { prisma: prisma as unknown as PrismaService, calls };
}

describe('SystemLogsService', () => {
  let ctx: ReturnType<typeof makePrisma>;
  let service: SystemLogsService;

  beforeEach(() => {
    ctx = makePrisma();
    service = new SystemLogsService(ctx.prisma);
  });

  it('menjalankan filter ke where', async () => {
    await service.list({
      entity: 'SYNC_BATCH',
      action: 'BATCH_CREATED',
      hospitalCode: 'RS-001',
      actorType: 'USER',
    });

    const where = (ctx.prisma.systemLog.count as any).mock.calls[0][0].where;
    expect(where).toMatchObject({
      logEntity: 'SYNC_BATCH',
      actionType: 'BATCH_CREATED',
      hospitalCode: 'RS-001',
      actorType: 'USER',
    });
  });

  it('pencarian q masuk ke message (case-insensitive)', async () => {
    await service.list({ q: 'batch' });
    const where = (ctx.prisma.systemLog.count as any).mock.calls[0][0].where;
    expect(where.message).toEqual({ contains: 'batch', mode: 'insensitive' });
  });

  it('rentang tanggal masuk ke createdAt', async () => {
    await service.list({ from: '2026-10-01', to: '2026-10-22' });
    const where = (ctx.prisma.systemLog.count as any).mock.calls[0][0].where;
    expect(where.createdAt.gte).toBeInstanceOf(Date);
    expect(where.createdAt.lte).toBeInstanceOf(Date);
    expect(where.createdAt.gte.getTime()).toBeLessThan(where.createdAt.lte.getTime());
  });

  it('tanggal polos berarti satu hari penuh (UTC)', async () => {
    await service.list({ from: '2026-10-22', to: '2026-10-22' });
    const where = (ctx.prisma.systemLog.count as any).mock.calls[0][0].where;
    const gte = where.createdAt.gte as Date;
    const lte = where.createdAt.lte as Date;
    // data di DB disimpan UTC -> rentang harus UTC, bukan waktu lokal server
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMinutes()).toBe(0);
    expect(lte.getUTCHours()).toBe(23);
    expect(lte.getUTCMinutes()).toBe(59);
    expect(lte.getTime() - gte.getTime()).toBeGreaterThan(23 * 3600 * 1000);
  });

  it('menolak tanggal tidak valid', async () => {
    await expect(service.list({ from: 'bukan-tanggal' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.list({ to: '???' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('membatasi page & limit', async () => {
    const res = await service.list({ page: 0, limit: 9999 });
    expect(res.page).toBe(1);
    expect(res.limit).toBe(200);

    const res2 = await service.list({ page: 3, limit: 25 });
    expect(res2.page).toBe(3);
    expect(res2.limit).toBe(25);
    const args = ctx.calls.findMany!.at(-1)!;
    expect(args.skip).toBe(50);
    expect(args.take).toBe(25);
    expect(args.orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
  });

  it('mengembalikan total, page, limit, data', async () => {
    const res = await service.list({});
    expect(res.total).toBe(7);
    expect(res.page).toBe(1);
    expect(res.limit).toBe(50);
    expect(res.data).toHaveLength(3);
  });

  it('distinctValues mengembalikan daftar entitas & aksi', async () => {
    const res = await service.distinctValues();
    expect(res.entities).toEqual(['SYNC_BATCH']);
    expect(res.actions).toEqual(['BATCH_CREATED']);
  });
});
