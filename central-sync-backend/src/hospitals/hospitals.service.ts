import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { Hospital } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { encrypt, decrypt } from '../common/crypto.util.js';
import { CreateHospitalDto, HeartbeatDto, UpdateHospitalDto } from './dto/hospital.dto.js';

const OFFLINE_AFTER_MS = 3 * 60_000;

@Injectable()
export class HospitalsService {
  private readonly logger = new Logger(HospitalsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const rows = await this.prisma.hospital.findMany({
      omit: { apiKeyEncrypted: true },
      orderBy: { id: 'asc' },
      include: {
        syncJobs: {
          where: { status: 'SUCCESS' },
          orderBy: { id: 'desc' },
          take: 1,
          include: {
            batch: {
              select: {
                batchCode: true,
                versionTag: true,
                preset: { select: { presetName: true, version: true } },
              },
            },
          },
        },
      },
    });

    return rows.map(({ syncJobs, ...h }) => {
      const lastJob = syncJobs?.[0];
      return {
        ...h,
        lastAppliedBatch: lastJob
          ? {
              batchCode: lastJob.batch.batchCode,
              versionTag: lastJob.batch.versionTag,
              presetName: lastJob.batch.preset?.presetName ?? null,
              completedAt: lastJob.completedAt,
            }
          : null,
      };
    });
  }

  async findOne(uuid: string) {
    const h = await this.prisma.hospital.findUnique({ where: { uuid }, omit: { apiKeyEncrypted: true } });
    if (!h) throw new NotFoundException('RS tidak ditemukan');
    return h;
  }

  async create(dto: CreateHospitalDto) {
    const exists = await this.prisma.hospital.findUnique({ where: { hospitalCode: dto.hospitalCode } });
    if (exists) throw new ConflictException(`hospital_code ${dto.hospitalCode} sudah ada`);

    return this.prisma.hospital.create({
      data: {
        uuid: randomUUID(),
        hospitalCode: dto.hospitalCode,
        hospitalName: dto.hospitalName,
        region: dto.region,
        appVersion: dto.appVersion,
        agentApiUrl: dto.agentApiUrl,
        apiKeyEncrypted: encrypt(dto.apiKey),
      },
      omit: { apiKeyEncrypted: true },
    });
  }

  async update(uuid: string, dto: UpdateHospitalDto) {
    await this.findOne(uuid);
    return this.prisma.hospital.update({
      where: { uuid },
      data: {
        hospitalName: dto.hospitalName,
        region: dto.region,
        appVersion: dto.appVersion,
        agentApiUrl: dto.agentApiUrl,
        isActive: dto.isActive,
        apiKeyEncrypted: dto.apiKey ? encrypt(dto.apiKey) : undefined,
      },
      omit: { apiKeyEncrypted: true },
    });
  }

  /** Dipanggil agent RS tiap 30-60 detik. */
  async heartbeat(hospital: Hospital, dto: HeartbeatDto) {
    await this.prisma.hospital.update({
      where: { id: hospital.id },
      data: { appVersion: dto.appVersion, lastHeartbeatAt: new Date(), connectionStatus: 'ONLINE' },
    });
    return { status: 'OK', serverTime: new Date().toISOString() };
  }

  /** RS yang heartbeat-nya berhenti > 3 menit ditandai OFFLINE. */
  @Interval(60_000)
  async markOffline() {
    try {
      const res = await this.prisma.hospital.updateMany({
        where: { connectionStatus: 'ONLINE', lastHeartbeatAt: { lt: new Date(Date.now() - OFFLINE_AFTER_MS) } },
        data: { connectionStatus: 'OFFLINE' },
      });
      if (res.count) this.logger.warn(`${res.count} RS ditandai OFFLINE (heartbeat berhenti)`);
    } catch (e) {
      this.logger.error(`markOffline gagal: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * Mengambil data menu RS saat ini menggunakan pendekatan Hybrid:
   * 1. Coba Live Query langsung ke Agent RS via HTTP GET /local/menus
   * 2. Jika gagal / RS offline: fallback ke data batch distribusi terakhir yang sukses di Central
   */
  async getHospitalMenus(uuid: string) {
    const hospital = await this.prisma.hospital.findUnique({ where: { uuid } });
    if (!hospital) throw new NotFoundException('RS tidak ditemukan');

    // 1. Coba Live Query ke Agent RS
    let liveMenus: any[] | null = null;
    let liveError: string | null = null;

    try {
      let apiKey = '';
      try {
        apiKey = decrypt(hospital.apiKeyEncrypted);
      } catch {
        // Abaikan jika decrypt gagal
      }

      const base = hospital.agentApiUrl.replace(/\/+$/, '');
      const res = await fetch(`${base}/local/menus`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(3500),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          liveMenus = data.map((m: any) => ({
            id: m.id,
            uuid: m.uuid,
            menuCode: m.menuCode ?? m.menu_code,
            name: m.name,
            path: m.path ?? null,
            parentCode: m.parentCode ?? m.parent_code ?? null,
            orderIndex: m.orderIndex ?? m.order_index ?? 0,
            versionPatch: m.versionPatch ?? m.version_patch ?? 'v1.0.0',
            updatedAt: m.updatedAt ?? m.updated_at ?? null,
          }));
        }
      } else {
        liveError = `Agent RS merespon HTTP ${res.status}`;
      }
    } catch (e) {
      liveError = e instanceof Error ? e.message : String(e);
    }

    if (liveMenus !== null) {
      return {
        source: 'LIVE' as const,
        hospital: {
          uuid: hospital.uuid,
          hospitalCode: hospital.hospitalCode,
          hospitalName: hospital.hospitalName,
          connectionStatus: hospital.connectionStatus,
          appVersion: hospital.appVersion,
          agentApiUrl: hospital.agentApiUrl,
          lastHeartbeatAt: hospital.lastHeartbeatAt,
        },
        batchInfo: null,
        totalCount: liveMenus.length,
        menus: liveMenus,
        fetchedAt: new Date().toISOString(),
      };
    }

    // 2. Fallback: Ambil data dari batch distribusi terakhir yang SUKSES untuk RS ini di Central
    const lastSuccessJob = await this.prisma.syncJob.findFirst({
      where: {
        hospitalId: hospital.id,
        status: 'SUCCESS',
      },
      orderBy: { completedAt: 'desc' },
      include: {
        batch: {
          include: {
            preset: true,
          },
        },
      },
    });

    let fallbackMenus: any[] = [];
    let batchInfo: any = null;

    if (lastSuccessJob?.batch) {
      const batch = lastSuccessJob.batch;
      batchInfo = {
        batchCode: batch.batchCode,
        versionTag: batch.versionTag,
        presetName: batch.preset?.presetName ?? null,
        completedAt: lastSuccessJob.completedAt,
      };

      const payload = batch.payloadJson;
      if (Array.isArray(payload)) {
        fallbackMenus = payload
          .filter((item: any) => item.action_type !== 'DELETE')
          .map((item: any) => ({
            id: item.id,
            uuid: item.uuid,
            menuCode: item.menu_code ?? item.menuCode,
            name: item.name,
            path: item.path ?? null,
            parentCode: item.parent_code ?? item.parentCode ?? null,
            orderIndex: item.order_index ?? item.orderIndex ?? 0,
            versionPatch: item.version_patch ?? item.versionPatch ?? batch.versionTag,
            updatedAt: lastSuccessJob.completedAt,
          }));
      }
    }

    return {
      source: 'FALLBACK' as const,
      offlineReason: liveError || 'RS sedang offline atau agent tidak dapat dihubungi',
      hospital: {
        uuid: hospital.uuid,
        hospitalCode: hospital.hospitalCode,
        hospitalName: hospital.hospitalName,
        connectionStatus: hospital.connectionStatus,
        appVersion: hospital.appVersion,
        agentApiUrl: hospital.agentApiUrl,
        lastHeartbeatAt: hospital.lastHeartbeatAt,
      },
      batchInfo,
      totalCount: fallbackMenus.length,
      menus: fallbackMenus,
      fetchedAt: new Date().toISOString(),
    };
  }
}
