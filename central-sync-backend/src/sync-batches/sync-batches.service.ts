import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { SyncWorkerService } from '../sync-worker/sync-worker.service.js';
import { CreateBatchDto } from './dto/create-batch.dto.js';

@Injectable()
export class SyncBatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly worker: SyncWorkerService,
  ) {}

  /**
   * 1 transaksi: batch + batch_menu_items + sync_jobs (PENDING) + log.
   * Pengiriman sebenarnya dikerjakan worker (async), jadi endpoint cepat & tidak freeze.
   */
  async createBatch(dto: CreateBatchDto, userUuid: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      // 1) Preset WAJIB ada
      if (!dto.presetUuid) {
        throw new BadRequestException('Distribusi wajib memilih Preset');
      }

      const preset = await tx.menuPreset.findUnique({
        where: { uuid: dto.presetUuid },
        include: {
          items: {
            include: { menu: true },
            orderBy: { orderIndex: 'asc' },
          },
        },
      });
      if (!preset) throw new NotFoundException('Preset tidak ditemukan');

      const rawPresetVersion = preset.version || '1.0.0';
      const versionTag =
        dto.versionTag?.trim() ||
        (rawPresetVersion.startsWith('v') ? rawPresetVersion : `v${rawPresetVersion}`);

      // Auto-calculate targetVerNum jika kosong
      let targetVerNum = dto.targetVerNum;
      if (!targetVerNum || targetVerNum <= 0) {
        const latestBatch = await tx.syncBatch.findFirst({
          orderBy: { targetVerNum: 'desc' },
        });
        targetVerNum = (latestBatch?.targetVerNum ?? 0) + 1;
      }

      // Filter item aktif dari preset
      const activePresetItems = preset.items.filter((it) => !it.menu.deletedAt);
      if (!activePresetItems.length) {
        throw new BadRequestException('Tidak ada menu aktif di preset ini untuk dikirim');
      }

      // Validasi RS
      const hospitalUuids = dto.hospitalUuids ?? [];
      const hospitals = await tx.hospital.findMany({
        where:
          dto.hospitalScope === 'ALL'
            ? { isActive: true }
            : { uuid: { in: hospitalUuids }, isActive: true },
      });
      if (
        dto.hospitalScope === 'SELECTIVE' &&
        hospitals.length !== new Set(hospitalUuids).size
      ) {
        throw new BadRequestException('Sebagian RS tidak ditemukan atau nonaktif');
      }
      if (!hospitals.length) {
        throw new BadRequestException('Tidak ada RS target yang aktif');
      }

      // Menu yang soft-deleted (deleted_at terisi) ikut dikirim sebagai aksi DELETE (FM-5)
      const deletedMenus = await tx.masterMenu.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { id: 'asc' },
      });

      // Format Kode Batch: BATCH-YYYYMMDD-XXX (Index urut harian 3 digit)
      const todayDateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const todayPrefix = `BATCH-${todayDateStr}-`;
      const todayLatestBatch = await tx.syncBatch.findFirst({
        where: { batchCode: { startsWith: todayPrefix } },
        orderBy: { batchCode: 'desc' },
        select: { batchCode: true },
      });

      let nextDailyIndex = 1;
      if (todayLatestBatch?.batchCode) {
        const parts = todayLatestBatch.batchCode.split('-');
        const lastSeq = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(lastSeq)) {
          nextDailyIndex = lastSeq + 1;
        }
      }
      const batchCode = `${todayPrefix}${String(nextDailyIndex).padStart(3, '0')}`;

      const batch = await tx.syncBatch.create({
        data: {
          uuid: randomUUID(),
          batchCode,
          presetId: preset.id,
          versionTag,
          targetVerNum,
          minAppVersion: dto.minAppVersion || 'v1.0.0',
          menuScope: 'SELECTIVE',
          hospitalScope: dto.hospitalScope,
          createdBy: userUuid,
          payloadJson: [
            ...activePresetItems.map((it) => ({
              id: it.menu.id,
              uuid: it.menu.uuid,
              menu_code: it.menu.menuCode,
              name: it.name || it.menu.name,
              path: it.path ?? it.menu.path,
              icon: it.icon ?? it.menu.icon,
              parent_code: it.parentCode,
              order_index: it.orderIndex,
              version_patch: versionTag,
              action_type: 'UPSERT',
            })),
            ...deletedMenus.map((m) => ({
              id: m.id,
              uuid: m.uuid,
              menu_code: m.menuCode,
              name: m.name,
              path: m.path,
              icon: m.icon,
              parent_code: null,
              order_index: 0,
              version_patch: versionTag,
              action_type: 'DELETE',
            })),
          ],
        },
      });

      await tx.batchMenuItem.createMany({
        data: [
          ...activePresetItems.map((it) => ({
            batchId: batch.id,
            menuId: it.menu.id,
            actionType: 'UPSERT',
            versionPatch: versionTag,
          })),
          ...deletedMenus.map((m) => ({
            batchId: batch.id,
            menuId: m.id,
            actionType: 'DELETE',
            versionPatch: versionTag,
          })),
        ],
      });

      await tx.syncJob.createMany({
        data: hospitals.map((h) => ({
          uuid: randomUUID(),
          batchId: batch.id,
          hospitalId: h.id,
        })),
      });

      await tx.systemLog.create({
        data: {
          uuid: randomUUID(),
          logEntity: 'SYNC_BATCH',
          entityId: batch.uuid,
          actionType: 'BATCH_CREATED',
          actorType: 'USER',
          actorIdentifier: userUuid,
          payloadAfter: {
            preset: preset.presetName,
            versionTag,
            menus: activePresetItems.length,
            deletedMenus: deletedMenus.length,
            hospitals: hospitals.length,
            batchCode: batch.batchCode,
          },
          message:
            `Batch ${batch.batchCode} dibuat dari Preset ${preset.presetName} (${versionTag}): ${activePresetItems.length} menu` +
            `${deletedMenus.length ? ` (+${deletedMenus.length} dihapus)` : ''}` +
            ` ke ${hospitals.length} RS`,
        },
      });

      return {
        ...batch,
        totalMenus: activePresetItems.length,
        totalDeletedMenus: deletedMenus.length,
        totalHospitals: hospitals.length,
      };
    });

    // Trigger: job baru dibuat -> worker langsung mengirim (tidak nunggu polling).
    this.worker.wake();
    return result;
  }

  async findAll() {
    const batches = await this.prisma.syncBatch.findMany({
      orderBy: { id: 'desc' },
      take: 50,
      select: {
        id: true,
        uuid: true,
        batchCode: true,
        versionTag: true,
        targetVerNum: true,
        minAppVersion: true,
        menuScope: true,
        hospitalScope: true,
        createdAt: true,
        preset: {
          select: {
            presetName: true,
            version: true,
          },
        },
        creator: {
          select: {
            name: true,
            email: true,
          },
        },
        jobs: {
          select: {
            status: true,
          },
        },
      },
    });

    return batches.map((b) => {
      const counts = { PENDING: 0, IN_PROGRESS: 0, SUCCESS: 0, FAILED: 0, INCOMPATIBLE: 0 };
      for (const j of b.jobs) {
        if (j.status in counts) counts[j.status as keyof typeof counts]++;
      }
      return {
        id: b.id,
        uuid: b.uuid,
        batchCode: b.batchCode,
        versionTag: b.versionTag,
        targetVerNum: b.targetVerNum,
        minAppVersion: b.minAppVersion,
        menuScope: b.menuScope,
        hospitalScope: b.hospitalScope,
        createdAt: b.createdAt,
        preset: b.preset,
        creator: b.creator,
        totalJobs: b.jobs.length,
        jobCounts: counts,
        jobSummary: counts,
      };
    });
  }

  async findOne(uuid: string) {
    const batch = await this.prisma.syncBatch.findUnique({
      where: { uuid },
      include: {
        preset: true,
        creator: { select: { uuid: true, name: true, email: true } },
        jobs: {
          include: {
            hospital: {
              select: {
                uuid: true,
                hospitalCode: true,
                hospitalName: true,
                appVersion: true,
                connectionStatus: true,
              },
            },
          },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!batch) throw new NotFoundException('Batch tidak ditemukan');

    const counts = { PENDING: 0, IN_PROGRESS: 0, SUCCESS: 0, FAILED: 0, INCOMPATIBLE: 0 };
    for (const j of batch.jobs) {
      if (j.status in counts) counts[j.status as keyof typeof counts]++;
    }

    return {
      ...batch,
      totalJobs: batch.jobs.length,
      jobCounts: counts,
      jobSummary: counts,
    };
  }

  async findJobs(
    uuid: string,
    opts?: { status?: string; page?: number; limit?: number },
  ) {
    const batch = await this.prisma.syncBatch.findUnique({
      where: { uuid },
      select: { id: true },
    });
    if (!batch) throw new NotFoundException('Batch tidak ditemukan');

    const where: any = { batchId: batch.id };
    if (opts?.status) where.status = opts.status;

    const page = opts?.page || 1;
    const limit = opts?.limit || 20;

    const [total, data] = await this.prisma.$transaction([
      this.prisma.syncJob.count({ where }),
      this.prisma.syncJob.findMany({
        where,
        include: {
          hospital: {
            select: {
              uuid: true,
              hospitalCode: true,
              hospitalName: true,
              appVersion: true,
              connectionStatus: true,
              lastHeartbeatAt: true,
            },
          },
        },
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { total, page, limit, data };
  }

  retryBatch(uuid: string, userUuid: string, force = false) {
    return this.retryFailed(uuid, userUuid, force);
  }

  async findItems(uuid: string) {
    const batch = await this.prisma.syncBatch.findUnique({
      where: { uuid },
      select: { id: true },
    });
    if (!batch) throw new NotFoundException('Batch tidak ditemukan');

    const rows = await this.prisma.batchMenuItem.findMany({
      where: { batchId: batch.id },
      orderBy: { menuId: 'asc' },
      include: {
        menu: { select: { uuid: true, menuCode: true, name: true, icon: true } },
      },
    });
    return rows.map((r) => ({
      menuUuid: r.menu.uuid,
      menuCode: r.menu.menuCode,
      name: r.menu.name,
      icon: r.menu.icon,
      actionType: r.actionType,
      versionPatch: r.versionPatch,
    }));
  }

  async findPayload(uuid: string) {
    const b = await this.prisma.syncBatch.findUnique({
      where: { uuid },
      select: { batchCode: true, versionTag: true, payloadJson: true },
    });
    if (!b) throw new NotFoundException('Batch tidak ditemukan');
    return b;
  }

  /**
   * Kirim ulang semua job yang FAILED, PENDING, atau INCOMPATIBLE.
   */
  async retryFailed(uuid: string, userUuid: string, force = false) {
    const batch = await this.prisma.syncBatch.findUnique({ where: { uuid } });
    if (!batch) throw new NotFoundException('Batch tidak ditemukan');

    const failed = await this.prisma.syncJob.updateMany({
      where: { batchId: batch.id, status: 'FAILED' },
      data: {
        status: 'PENDING',
        retryCount: 0,
        nextRetryAt: null,
        errorMessage: null,
        completedAt: null,
      },
    });

    const pending = await this.prisma.syncJob.updateMany({
      where: { batchId: batch.id, status: 'PENDING' },
      data: {
        nextRetryAt: null,
      },
    });

    const incompatible = force
      ? await this.prisma.syncJob.updateMany({
          where: { batchId: batch.id, status: 'INCOMPATIBLE' },
          data: {
            status: 'PENDING',
            retryCount: 0,
            nextRetryAt: null,
            errorMessage: null,
            completedAt: null,
          },
        })
      : { count: 0 };

    const byStatus = {
      FAILED: failed.count,
      PENDING: pending.count,
      INCOMPATIBLE: incompatible.count,
    };
    const retried = byStatus.FAILED + byStatus.PENDING + byStatus.INCOMPATIBLE;

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'SYNC_BATCH',
        entityId: batch.uuid,
        actionType: 'RETRY_TRIGGERED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        payloadAfter: byStatus,
        message:
          `Kirim ulang ${retried} job pada ${batch.batchCode} ` +
          `(gagal ${byStatus.FAILED}, menunggu ${byStatus.PENDING}, tidak kompatibel ${byStatus.INCOMPATIBLE})`,
      },
    });

    if (retried > 0) this.worker.wake();

    return { retried, byStatus };
  }

  /**
   * "Kirim ulang" satu job RS spesifik pada sebuah batch (T-040 / FO-4).
   */
  async retryJob(batchUuid: string, jobUuid: string, userUuid: string, force = false) {
    const batch = await this.prisma.syncBatch.findUnique({ where: { uuid: batchUuid } });
    if (!batch) throw new NotFoundException('Batch tidak ditemukan');

    const job = await this.prisma.syncJob.findUnique({
      where: { uuid: jobUuid },
      include: { hospital: true },
    });
    if (!job || job.batchId !== batch.id) {
      throw new NotFoundException('Job RS tidak ditemukan pada batch ini');
    }

    if (job.status === 'SUCCESS') {
      throw new BadRequestException('Job sudah berstatus SUCCESS dan tidak perlu dikirim ulang');
    }

    if (job.status === 'IN_PROGRESS') {
      throw new BadRequestException('Job sedang berjalan (IN_PROGRESS). Harap tunggu proses selesai atau reaper');
    }

    if (job.status === 'INCOMPATIBLE' && !force) {
      throw new BadRequestException('Versi app RS tidak kompatibel. Gunakan opsi force jika ingin tetap mencoba');
    }

    const previousStatus = job.status;

    await this.prisma.syncJob.update({
      where: { id: job.id },
      data: {
        status: 'PENDING',
        retryCount: 0,
        nextRetryAt: null,
        errorMessage: null,
        completedAt: null,
      },
    });

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'SYNC_JOB',
        entityId: job.uuid,
        hospitalCode: job.hospital.hospitalCode,
        actionType: 'RETRY_TRIGGERED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        payloadBefore: { status: previousStatus, retryCount: job.retryCount },
        payloadAfter: { status: 'PENDING', retryCount: 0 },
        message: `Kirim ulang job individual RS ${job.hospital.hospitalCode} pada batch ${batch.batchCode} (status sebelumnya: ${previousStatus})`,
      },
    });

    this.worker.wake();

    return {
      success: true,
      jobUuid: job.uuid,
      hospitalCode: job.hospital.hospitalCode,
      status: 'PENDING',
    };
  }
}
