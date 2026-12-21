import { describe, expect, it, beforeEach, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { SyncBatchesService } from '../src/sync-batches/sync-batches.service.js';
import { SyncWorkerService } from '../src/sync-worker/sync-worker.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

function makeWorker() {
  return { wake: vi.fn() } as unknown as SyncWorkerService & { wake: ReturnType<typeof vi.fn> };
}

function makePrisma(over: Record<string, unknown> = {}) {
  const state = {
    batch: { id: 1, uuid: 'b-1', batchCode: 'BATCH-1' },
    job: {
      id: 10,
      uuid: 'job-1',
      batchId: 1,
      hospitalId: 5,
      status: 'FAILED',
      retryCount: 3,
      hospital: { hospitalCode: 'RS-TEST' },
    },
    updateManyCalls: [] as { where: unknown; data: unknown }[],
    jobUpdateCalls: [] as { where: unknown; data: unknown }[],
    logs: [] as unknown[],
    ...over,
  };

  const prisma = {
    syncBatch: {
      findUnique: vi.fn(async () => state.batch),
    },
    syncJob: {
      findUnique: vi.fn(async () => state.job),
      update: vi.fn(async (args: { where: unknown; data: unknown }) => {
        state.jobUpdateCalls.push(args);
        return { ...state.job, ...(args.data as Record<string, unknown>) };
      }),
      updateMany: vi.fn(async (args: { where: unknown; data: unknown }) => {
        state.updateManyCalls.push(args);
        // jumlah job yang cocok per status (simulasi sederhana)
        const status = (args.where as { status?: string }).status;
        const counts: Record<string, number> = { FAILED: 2, PENDING: 1, INCOMPATIBLE: 1 };
        return { count: status ? (counts[status] ?? 0) : 0 };
      }),
    },
    systemLog: {
      create: vi.fn(async (args: { data: unknown }) => {
        state.logs.push(args.data);
        return args.data;
      }),
    },
    $transaction: vi.fn(async () => ({ uuid: 'b-1', batchCode: 'BATCH-1' })),
  };

  return { prisma: prisma as unknown as PrismaService, state };
}

describe('SyncBatchesService - kirim ulang (retryBatch)', () => {
  let ctx: ReturnType<typeof makePrisma>;
  let worker: ReturnType<typeof makeWorker>;
  let service: SyncBatchesService;

  beforeEach(() => {
    ctx = makePrisma();
    worker = makeWorker();
    service = new SyncBatchesService(ctx.prisma, worker);
  });

  it('404 kalau batch tidak ada', async () => {
    (ctx.prisma.syncBatch.findUnique as any).mockResolvedValueOnce(null);
    await expect(service.retryBatch('x', 'user', false)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('job FAILED dikembalikan ke PENDING dengan retryCount 0', async () => {
    await service.retryBatch('b-1', 'user', false);

    const failedCall = ctx.state.updateManyCalls.find(
      (c) => (c.where as { status?: string }).status === 'FAILED',
    );
    expect(failedCall?.data).toMatchObject({
      status: 'PENDING',
      retryCount: 0,
      nextRetryAt: null,
      errorMessage: null,
      completedAt: null,
    });
  });

  it('job PENDING hanya dibersihkan jadwalnya, retryCount tidak direset', async () => {
    await service.retryBatch('b-1', 'user', false);

    const pendingCall = ctx.state.updateManyCalls.find(
      (c) => (c.where as { status?: string }).status === 'PENDING',
    );
    expect(pendingCall?.where).toMatchObject({ status: 'PENDING' });
    expect(pendingCall?.data).toEqual({ nextRetryAt: null });
    expect(pendingCall?.data).not.toHaveProperty('retryCount');
  });

  it('job INCOMPATIBLE hanya ikut kalau flag diminta', async () => {
    await service.retryBatch('b-1', 'user', false);
    expect(
      ctx.state.updateManyCalls.some((c) => (c.where as { status?: string }).status === 'INCOMPATIBLE'),
    ).toBe(false);

    await service.retryBatch('b-1', 'user', true);
    const inc = ctx.state.updateManyCalls.find(
      (c) => (c.where as { status?: string }).status === 'INCOMPATIBLE',
    );
    expect(inc?.data).toMatchObject({ status: 'PENDING', retryCount: 0 });
  });

  it('job SUCCESS / IN_PROGRESS tidak disentuh', async () => {
    await service.retryBatch('b-1', 'user', true);
    const statuses = ctx.state.updateManyCalls.map((c) => (c.where as { status?: string }).status);
    expect(statuses).not.toContain('SUCCESS');
    expect(statuses).not.toContain('IN_PROGRESS');
  });

  it('memanggil worker.wake() dan menulis log', async () => {
    const res = await service.retryBatch('b-1', 'user', true);

    expect(worker.wake).toHaveBeenCalled();
    expect(res.retried).toBe(4);
    expect(res.byStatus).toEqual({ FAILED: 2, PENDING: 1, INCOMPATIBLE: 1 });
    expect(ctx.state.logs).toHaveLength(1);
  });
});

describe('SyncBatchesService - retry individual job (retryJob / T-040)', () => {
  let ctx: ReturnType<typeof makePrisma>;
  let worker: ReturnType<typeof makeWorker>;
  let service: SyncBatchesService;

  beforeEach(() => {
    ctx = makePrisma();
    worker = makeWorker();
    service = new SyncBatchesService(ctx.prisma, worker);
  });

  it('berhasil retry individual job FAILED -> status PENDING dan wake worker', async () => {
    const res = await service.retryJob('b-1', 'job-1', 'user-1', false);

    expect(res.success).toBe(true);
    expect(res.status).toBe('PENDING');
    expect(worker.wake).toHaveBeenCalled();
    expect(ctx.state.jobUpdateCalls).toHaveLength(1);
    expect(ctx.state.jobUpdateCalls[0].data).toMatchObject({
      status: 'PENDING',
      retryCount: 0,
      nextRetryAt: null,
      errorMessage: null,
    });
  });

  it('menolak retry job yang sudah SUCCESS', async () => {
    ctx.state.job.status = 'SUCCESS';
    await expect(service.retryJob('b-1', 'job-1', 'user-1', false)).rejects.toThrow(
      'tidak perlu dikirim ulang',
    );
  });

  it('menolak retry job INCOMPATIBLE jika force=false, dan mengizinkan jika force=true', async () => {
    ctx.state.job.status = 'INCOMPATIBLE';
    await expect(service.retryJob('b-1', 'job-1', 'user-1', false)).rejects.toThrow(
      'tidak kompatibel',
    );

    const res = await service.retryJob('b-1', 'job-1', 'user-1', true);
    expect(res.success).toBe(true);
    expect(res.status).toBe('PENDING');
  });
});

describe('SyncBatchesService - trigger worker', () => {
  it('createBatch memanggil worker.wake() setelah transaksi selesai', async () => {
    const ctx = makePrisma();
    const worker = makeWorker();
    const service = new SyncBatchesService(ctx.prisma, worker);

    await service.createBatch(
      {
        presetUuid: '00000000-0000-0000-0000-000000000001',
        versionTag: 'v1',
        targetVerNum: 1,
        minAppVersion: 'v1.0.0',
        hospitalScope: 'ALL',
      },
      'user',
    );

    expect(worker.wake).toHaveBeenCalledTimes(1);
  });
});

describe('SyncWorkerService - boot', () => {
  it('onModuleInit membersihkan jadwal backoff basi lalu wake', async () => {
    const updateMany = vi.fn(async () => ({ count: 3 }));
    const queryRaw = vi.fn(async () => [] as { id: number }[]);
    const prisma = {
      syncJob: { updateMany },
      $queryRaw: queryRaw,
    } as unknown as PrismaService;

    const worker = new SyncWorkerService(prisma);
    const wake = vi.spyOn(worker, 'wake').mockImplementation(() => {});

    await worker.onModuleInit();

    expect(updateMany).toHaveBeenCalledWith({
      where: { status: 'PENDING', nextRetryAt: { not: null } },
      data: { nextRetryAt: null },
    });
    expect(wake).toHaveBeenCalled();
  });
});
