import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { randomUUID } from 'crypto';
import { SyncCallbackService } from '../src/sync-worker/sync-callback.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

describe('T-053: Pengujian Skenario Error-Only Forward (Database Integration)', () => {
  let prisma: PrismaClient;
  let service: SyncCallbackService;
  let testHospital: any;
  let testBatch: any;
  let testJobSuccess: any;
  let testJobFailed: any;

  beforeAll(async () => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
    });

    service = new SyncCallbackService(prisma as unknown as PrismaService);

    // 1. Setup data dummy untuk pengujian
    const suffix = Date.now().toString().slice(-6);
    testHospital = await prisma.hospital.create({
      data: {
        uuid: randomUUID(),
        hospitalCode: `RS-TEST-${suffix}`,
        hospitalName: `RS Uji Coba ${suffix}`,
        appVersion: 'v1.0.0',
        agentApiUrl: 'http://localhost:3001',
        apiKeyEncrypted: 'dummy-encrypted-key',
        isActive: true,
      },
    });

    testBatch = await prisma.syncBatch.create({
      data: {
        uuid: randomUUID(),
        batchCode: `BATCH-TEST-1-${suffix}`,
        versionTag: 'v1.0.0',
        targetVerNum: 1000000,
        menuScope: 'GLOBAL',
        hospitalScope: 'ALL',
        payloadJson: [],
      },
    });

    const testBatch2 = await prisma.syncBatch.create({
      data: {
        uuid: randomUUID(),
        batchCode: `BATCH-TEST-2-${suffix}`,
        versionTag: 'v1.0.0',
        targetVerNum: 1000000,
        menuScope: 'GLOBAL',
        hospitalScope: 'ALL',
        payloadJson: [],
      },
    });

    // Job 1 untuk skenario Sukses
    testJobSuccess = await prisma.syncJob.create({
      data: {
        uuid: randomUUID(),
        batchId: testBatch.id,
        hospitalId: testHospital.id,
        status: 'IN_PROGRESS',
      },
    });

    // Job 2 untuk skenario Gagal
    testJobFailed = await prisma.syncJob.create({
      data: {
        uuid: randomUUID(),
        batchId: testBatch2.id,
        hospitalId: testHospital.id,
        status: 'IN_PROGRESS',
      },
    });
  });

  afterAll(async () => {
    // Cleanup data pengujian agar database tetap bersih
    if (testJobSuccess?.id) await prisma.syncJob.delete({ where: { id: testJobSuccess.id } }).catch(() => {});
    if (testJobFailed?.id) await prisma.syncJob.delete({ where: { id: testJobFailed.id } }).catch(() => {});
    if (testBatch?.id) await prisma.syncBatch.delete({ where: { id: testBatch.id } }).catch(() => {});
    if (testHospital?.id) {
      await prisma.systemLog.deleteMany({ where: { hospitalCode: testHospital.hospitalCode } }).catch(() => {});
      await prisma.hospital.delete({ where: { id: testHospital.id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('SKENARIO 1: Eksekusi SUKSES di RS -> Status Job SUKSES, tetapi TIDAK menulis ke system_logs', async () => {
    // Hitung log awal untuk RS ini
    const initialLogCount = await prisma.systemLog.count({
      where: { hospitalCode: testHospital.hospitalCode },
    });
    expect(initialLogCount).toBe(0);

    // Agent RS mengirim callback status HTTP 200 (Sukses)
    const res = await service.handleCallback(testHospital, {
      jobUuid: testJobSuccess.uuid,
      httpStatus: 200,
    });

    expect(res).toEqual({ status: 'SUCCESS' });

    // Verifikasi 1: status job di database telah terupdate menjadi SUCCESS
    const updatedJob = await prisma.syncJob.findUnique({ where: { id: testJobSuccess.id } });
    expect(updatedJob?.status).toBe('SUCCESS');
    expect(updatedJob?.lastHttpStatus).toBe(200);

    // Verifikasi 2 (Inti Error-Only): tabel system_logs TIDAK bertambah baris baru sama sekali
    const currentLogCount = await prisma.systemLog.count({
      where: { hospitalCode: testHospital.hospitalCode },
    });
    expect(currentLogCount).toBe(0); // Tetap 0, tidak ada penumpukan log!
  });

  it('SKENARIO 2: Eksekusi GAGAL di RS -> Status Job FAILED, rincian teknis error diteruskan ke system_logs', async () => {
    // Objek detail teknis error yang dikirim oleh Agent RS saat gagal di lokal
    const errorDetailTeknis = {
      code: '23503',
      name: 'foreign_key_violation',
      durationMs: 78,
      targetTable: 'simrs_menus',
      failedRecord: {
        menuCode: 'LAB_PATOLOGI_KHUSUS',
        parentCode: 'LAB_TIDAK_ADA',
      },
      agentEngine: 'PostgreSQL 15',
    };

    // Agent RS mengirim callback status HTTP 500 (Gagal) + detail teknis
    const res = await service.handleCallback(testHospital, {
      jobUuid: testJobFailed.uuid,
      httpStatus: 500,
      errorMessage: 'Foreign key constraint fk_parent_code gagal pada tabel simrs_menus lokal',
      errorDetail: errorDetailTeknis,
    });

    expect(res).toEqual({ status: 'FAILED' });

    // Verifikasi 1: status job di database berubah menjadi FAILED
    const updatedJob = await prisma.syncJob.findUnique({ where: { id: testJobFailed.id } });
    expect(updatedJob?.status).toBe('FAILED');
    expect(updatedJob?.lastHttpStatus).toBe(500);
    expect(updatedJob?.errorMessage).toContain('Foreign key constraint fk_parent_code');

    // Verifikasi 2 (Inti Error-Only): log baru DIBUAT di system_logs dengan data teknis lengkap
    const logs = await prisma.systemLog.findMany({
      where: { hospitalCode: testHospital.hospitalCode },
    });

    expect(logs).toHaveLength(1);
    const errorLog = logs[0];

    expect(errorLog.actionType).toBe('EXECUTE_FAILED');
    expect(errorLog.logEntity).toBe('SYNC_JOB');
    expect(errorLog.entityId).toBe(testJobFailed.uuid);
    expect(errorLog.actorType).toBe('AGENT');
    expect(errorLog.actorIdentifier).toBe(testHospital.hospitalCode);
    expect(errorLog.message?.toLowerCase()).toContain('foreign key constraint fk_parent_code');

    // Verifikasi 3: payloadAfter menyimpan detail error teknis RS persis dalam format JSON
    expect(errorLog.payloadAfter).toEqual(errorDetailTeknis);
  });
});
