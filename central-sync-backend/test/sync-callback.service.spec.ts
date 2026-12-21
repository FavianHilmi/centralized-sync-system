import { describe, expect, it, beforeEach, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { SyncCallbackService } from '../src/sync-worker/sync-callback.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { Hospital } from '@prisma/client';

describe('SyncCallbackService (T-053 Error-Only Forward)', () => {
  let service: SyncCallbackService;
  let mockJob: any;
  let mockPrisma: any;
  const mockHospital: Hospital = {
    id: 1,
    uuid: 'hosp-uuid-1',
    hospitalCode: 'RSUD-TARAKAN',
    name: 'RSUD Tarakan',
    apiKeyHash: 'hash',
    status: 'ACTIVE',
    agentVersion: 'v1.0.0',
    assignedPresetId: 1,
    lastHeartbeatAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockJob = {
      id: 10,
      uuid: 'job-uuid-123',
      hospitalId: 1,
      status: 'IN_PROGRESS',
    };

    mockPrisma = {
      syncJob: {
        findUnique: vi.fn(async () => mockJob),
        update: vi.fn(async () => ({ ...mockJob, status: 'SUCCESS' })),
      },
      systemLog: {
        create: vi.fn(async (args) => args.data),
      },
    };

    service = new SyncCallbackService(mockPrisma as unknown as PrismaService);
  });

  it('gagal jika job tidak ditemukan atau bukan milik RS yang memanggil', async () => {
    mockPrisma.syncJob.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.handleCallback(mockHospital, { jobUuid: 'random-uuid', httpStatus: 200 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('idempotent jika job sudah SUCCESS', async () => {
    mockJob.status = 'SUCCESS';
    const res = await service.handleCallback(mockHospital, { jobUuid: mockJob.uuid, httpStatus: 200 });
    expect(res).toEqual({ status: 'ALREADY_SUCCESS' });
    expect(mockPrisma.syncJob.update).not.toHaveBeenCalled();
    expect(mockPrisma.systemLog.create).not.toHaveBeenCalled();
  });

  it('Strategi 2: jika eksekusi SUKSES (2xx), update syncJob SUCCESS tetapi TIDAK menulis systemLog', async () => {
    const res = await service.handleCallback(mockHospital, {
      jobUuid: mockJob.uuid,
      httpStatus: 200,
    });

    expect(res).toEqual({ status: 'SUCCESS' });
    expect(mockPrisma.syncJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: mockJob.id },
        data: expect.objectContaining({ status: 'SUCCESS', lastHttpStatus: 200 }),
      }),
    );
    // Verifikasi: tidak ada log sukses di system_logs untuk menghindari log bloat
    expect(mockPrisma.systemLog.create).not.toHaveBeenCalled();
  });

  it('Strategi 2: jika eksekusi GAGAL (5xx / 4xx), update syncJob FAILED dan TERUSKAN errorDetail ke systemLog', async () => {
    const errorDetail = {
      code: '23503',
      name: 'foreign_key_violation',
      durationMs: 42,
      targetTable: 'simrs_menus',
    };

    const res = await service.handleCallback(mockHospital, {
      jobUuid: mockJob.uuid,
      httpStatus: 500,
      errorMessage: 'Foreign key constraint violation pada simrs_menus',
      errorDetail,
    });

    expect(res).toEqual({ status: 'FAILED' });
    expect(mockPrisma.syncJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: mockJob.id },
        data: expect.objectContaining({ status: 'FAILED', lastHttpStatus: 500 }),
      }),
    );

    // Verifikasi: systemLog dibuat dengan actionType EXECUTE_FAILED dan payloadAfter berisi errorDetail
    expect(mockPrisma.systemLog.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.systemLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          logEntity: 'SYNC_JOB',
          entityId: mockJob.uuid,
          hospitalCode: 'RSUD-TARAKAN',
          actionType: 'EXECUTE_FAILED',
          actorType: 'AGENT',
          actorIdentifier: 'RSUD-TARAKAN',
          payloadAfter: errorDetail,
        }),
      }),
    );
  });
});
