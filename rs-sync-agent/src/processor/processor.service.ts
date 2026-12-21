import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { LocalSyncInbox } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CentralService } from '../central/central.service.js';
import { sortParentFirst } from '../common/sort-parent-first.js';
import { isValidVersion } from '../common/version.util.js';
import { sanitizeMessage } from '../common/log-sanitize.util.js';

interface PayloadItem {
  id: number;
  uuid: string;
  menu_code: string;
  name?: string;
  path?: string | null;
  parent_code?: string | null;
  order_index?: number;
  version_patch: string;
  action_type: 'UPSERT' | 'DELETE';
}

/** Payload tidak valid -> dilaporkan sebagai HTTP 422 (bukan 500). */
class PayloadError extends Error {}

/** Hasil apply: ringkasan hasil sinkronisasi menu */
interface ApplyResult {
  summary: string;
}

const toJson = (v: unknown) => JSON.parse(JSON.stringify(v));

/**
 * Menghitung hash SHA-256 dari representasi struktur susunan menu.
 * Membandingkan menu_code, name, path, parent_code, dan order_index secara deterministik.
 */
function computeMenuChecksum(
  menus: Array<{
    menuCode: string;
    name: string;
    path: string | null;
    parentCode: string | null;
    orderIndex: number;
  }>,
): string {
  const sorted = [...menus].sort((a, b) => a.menuCode.localeCompare(b.menuCode));
  const normalized = sorted.map((m) => ({
    c: m.menuCode,
    n: (m.name || '').trim(),
    p: m.path ?? null,
    pc: m.parentCode ?? null,
    o: m.orderIndex ?? 0,
  }));
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

@Injectable()
export class ProcessorService {
  private readonly logger = new Logger(ProcessorService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly central: CentralService,
  ) {}

  /** Berurutan (bukan paralel) supaya urutan batch tetap terjaga. */
  @Interval(2000)
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const pending = await this.prisma.localSyncInbox.findMany({
        where: { status: 'PENDING' },
        orderBy: { id: 'asc' },
        take: 5,
        select: { id: true },
      });
      for (const row of pending) await this.processInbox(row.id);
    } catch (e) {
      this.logger.error(`tick gagal: ${e instanceof Error ? e.message : e}`);
    } finally {
      this.running = false;
    }
  }

  private async processInbox(id: number) {
    const claimed = await this.prisma.localSyncInbox.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'PROCESSING' },
    });
    if (!claimed.count) return;
    const inbox = await this.prisma.localSyncInbox.findUniqueOrThrow({ where: { id } });

    const startTime = Date.now();
    try {
      // 1) Catat backup snapshot menu & permission SEBELUM transaksi distribusi dimulai
      //    (agar tidak ikut ter-rollback jika transaksi di bawah gagal)
      await this.prisma.localMenuBackup.deleteMany({ where: { batchCode: inbox.batchCode } });
      await this.prisma.localMenuBackup.create({
        data: {
          batchCode: inbox.batchCode,
          snapshotMenuJson: toJson(await this.prisma.localMasterMenu.findMany()),
          snapshotPermissionJson: toJson(await this.prisma.localRolePermission.findMany()),
        },
      });

      const { summary } = await this.apply(inbox);

      // 2) Distribusi menu sukses tanpa error: hapus data backup karena tidak perlu rollback
      await this.prisma.localMenuBackup.deleteMany({
        where: { batchCode: inbox.batchCode },
      });

      // Status ditulis DI LUAR transaksi data menu (transaksi sudah commit).
      await this.prisma.localSyncInbox.update({
        where: { id },
        data: { status: 'SUCCESS', resultHttpStatus: 200, errorMessage: null, processedAt: new Date(), callbackSentAt: null },
      });
      await this.central.logLocal(inbox.uuid, 'EXECUTE_SUCCESS', `Batch ${inbox.batchCode}: ${summary}`);
    } catch (e) {
      // Transaksi sudah rollback otomatis: DB menu kembali seperti sebelum batch.
      const rawMessage = e instanceof Error ? e.message : String(e);
      const message = sanitizeMessage(rawMessage, 500);

      const errObj = e as Record<string, any>;
      const errorDetail = {
        name: e instanceof Error ? e.name : 'UnknownError',
        code: errObj?.code ?? (e instanceof PayloadError ? 'PAYLOAD_ERROR' : 'DML_ERROR'),
        meta: errObj?.meta ? JSON.parse(JSON.stringify(errObj.meta)) : undefined,
        durationMs: Date.now() - startTime,
        batchCode: inbox.batchCode,
        versionTag: inbox.versionTag,
      };

      const serializedError = JSON.stringify({
        message,
        detail: errorDetail,
      });

      await this.prisma.localSyncInbox.update({
        where: { id },
        data: {
          status: 'FAILED',
          resultHttpStatus: e instanceof PayloadError ? 422 : 500,
          errorMessage: serializedError,
          processedAt: new Date(),
          callbackSentAt: null,
        },
      });
      await this.central.logLocal(inbox.uuid, 'EXECUTE_FAILED', `Batch ${inbox.batchCode} gagal, di-rollback: ${message}`);
    }

    await this.central.sendCallback(id); // real-time; jika gagal, dicoba ulang oleh flushCallbacks
  }

  /** Seluruh perubahan dalam SATU transaksi: gagal di tengah = semua dibatalkan. */
  private async apply(inbox: LocalSyncInbox): Promise<ApplyResult> {
    const items = this.parsePayload(inbox.payloadJson);
    const upserts = sortParentFirst(items.filter((i) => i.action_type === 'UPSERT')); // parent dulu
    const deletes = items.filter((i) => i.action_type === 'DELETE');

    let created = 0, updated = 0, deleted = 0;
    let isIdentical = false;

    await this.prisma.$transaction(
      async (tx) => {
        // 1) Ambil seluruh menu lokal saat ini
        const currentLocalMenus = await tx.localMasterMenu.findMany();

        // 2) CHECKSUM / DIRTY CHECK:
        // Bandingkan isi susunan menu lokal dengan payload incoming (upserts).
        // Jika deletes kosong dan isi susunan menu sama persis, lewati query DML.
        if (deletes.length === 0 && currentLocalMenus.length === upserts.length) {
          const incomingChecksum = computeMenuChecksum(
            upserts.map((u) => ({
              menuCode: u.menu_code,
              name: u.name || '',
              path: u.path ?? null,
              parentCode: u.parent_code ?? null,
              orderIndex: u.order_index ?? 0,
            })),
          );

          const localChecksum = computeMenuChecksum(
            currentLocalMenus.map((l) => ({
              menuCode: l.menuCode,
              name: l.name,
              path: l.path,
              parentCode: l.parentCode,
              orderIndex: l.orderIndex,
            })),
          );

          if (incomingChecksum === localChecksum) {
            isIdentical = true;

            // Perbarui data tracking preset aktif
            await tx.localAppliedPreset.upsert({
              where: { id: 1 },
              create: {
                id: 1,
                presetVersion: inbox.versionTag,
                batchCode: inbox.batchCode,
                appliedAt: new Date(),
              },
              update: {
                presetVersion: inbox.versionTag,
                batchCode: inbox.batchCode,
                appliedAt: new Date(),
              },
            });

            return; // Selesai cepat tanpa I/O database
          }
        }

        // 3) UPSERT, parent lebih dulu
        const createdIds: number[] = [];
        for (const m of upserts) {
          const existing = await tx.localMasterMenu.findUnique({ where: { menuCode: m.menu_code } });
          const data = {
            name: m.name as string,
            path: m.path ?? null,
            parentCode: m.parent_code ?? null,
            orderIndex: m.order_index ?? 0,
            versionPatch: m.version_patch,
          };
          if (existing) {
            await tx.localMasterMenu.update({ where: { id: existing.id }, data });
            updated++;
          } else {
            await tx.localMasterMenu.create({ data: { id: m.id, uuid: m.uuid, menuCode: m.menu_code, ...data } });
            createdIds.push(m.id);
            created++;
          }
        }

        // 4) REKONSILIASI PENUH (FULL MIRROR):
        // Hapus menu di DB lokal yang TIDAK ADA dalam daftar preset baru (upserts),
        // serta menu yang dieksplisitkan sebagai DELETE oleh central.
        const incomingUpsertCodes = new Set(upserts.map((m) => m.menu_code));

        // Kumpulkan menu yang harus dibersihkan
        const unlistedMenus = currentLocalMenus.filter((m) => !incomingUpsertCodes.has(m.menuCode));
        const deleteMap = new Map<string, { id: number; menu_code: string; parent_code?: string | null }>();

        for (const m of unlistedMenus) {
          deleteMap.set(m.menuCode, { id: m.id, menu_code: m.menuCode, parent_code: m.parentCode });
        }
        for (const m of deletes) {
          const existing = currentLocalMenus.find((x) => x.menuCode === m.menu_code);
          if (existing) {
            deleteMap.set(existing.menuCode, { id: existing.id, menu_code: existing.menuCode, parent_code: existing.parentCode });
          }
        }

        // Urutkan anak lebih dulu, baru parent (agar relasi tree foreign key aman saat dihapus)
        const itemsToDelete = sortParentFirst(
          Array.from(deleteMap.values()).map((it) => ({
            ...it,
            parent_code: it.parent_code ?? null,
          })),
        ).reverse();

        for (const m of itemsToDelete) {
          await tx.localRolePermission.deleteMany({ where: { menuId: m.id } });
          await tx.localMasterMenu.delete({ where: { id: m.id } });
          deleted++;
        }

        // 5) Kebijakan permission menu baru: role tertentu otomatis dapat can_view
        const roleNames = (process.env.AUTO_GRANT_VIEW_ROLES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
        if (createdIds.length && roleNames.length) {
          const roles = await tx.localRole.findMany({ where: { roleName: { in: roleNames } } });
          if (roles.length) {
            await tx.localRolePermission.createMany({
              data: roles.flatMap((r) => createdIds.map((menuId) => ({ roleId: r.id, menuId, canView: true }))),
              skipDuplicates: true,
            });
          }
        }

        // 6) Catat preset yang baru saja berhasil diaplikasikan
        await tx.localAppliedPreset.upsert({
          where: { id: 1 },
          create: {
            id: 1,
            presetVersion: inbox.versionTag,
            batchCode: inbox.batchCode,
            appliedAt: new Date(),
          },
          update: {
            presetVersion: inbox.versionTag,
            batchCode: inbox.batchCode,
            appliedAt: new Date(),
          },
        });
      },
      { timeout: 30_000 },
    );

    const summary = isIdentical
      ? `Menu identik (0 dibuat, 0 diubah, 0 dihapus)`
      : `${created} dibuat, ${updated} diubah, ${deleted} dihapus`;
    return { summary };
  }

  private parsePayload(raw: unknown): PayloadItem[] {
    if (!Array.isArray(raw) || raw.length === 0) throw new PayloadError('payload kosong atau bukan array');
    return raw.map((r, i) => {
      const it = r as Partial<PayloadItem>;
      const where = `payload[${i}]`;
      if (!Number.isInteger(it.id)) throw new PayloadError(`${where}.id harus integer`);
      if (typeof it.uuid !== 'string' || !it.uuid) throw new PayloadError(`${where}.uuid wajib`);
      if (typeof it.menu_code !== 'string' || !it.menu_code) throw new PayloadError(`${where}.menu_code wajib`);
      if (typeof it.version_patch !== 'string' || !it.version_patch) throw new PayloadError(`${where}.version_patch wajib`);
      // Versi dari central harus format vX.Y.Z supaya guard downgrade bisa membandingkan.
      if (!isValidVersion(it.version_patch)) {
        throw new PayloadError(`${where}.version_patch harus format vX.Y.Z (dapat "${it.version_patch}")`);
      }
      if (it.action_type !== 'UPSERT' && it.action_type !== 'DELETE') {
        throw new PayloadError(`${where}.action_type harus UPSERT/DELETE`);
      }
      if (it.action_type === 'UPSERT' && (typeof it.name !== 'string' || !it.name)) {
        throw new PayloadError(`${where}.name wajib untuk UPSERT`);
      }
      return it as PayloadItem;
    });
  }
}
