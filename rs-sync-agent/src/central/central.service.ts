import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';

const TIMEOUT_MS = 10_000;

@Injectable()
export class CentralService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CentralService.name);
  private flushing = false;

  constructor(private readonly prisma: PrismaService) {}

  private headers() {
    return {
      'Content-Type': 'application/json',
      'X-Hospital-Code': process.env.HOSPITAL_CODE ?? '',
      Authorization: `Bearer ${process.env.AGENT_API_KEY ?? ''}`,
    };
  }

  private get base() {
    return (process.env.CENTRAL_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  }

  async onApplicationBootstrap() {
    // Crash saat PROCESSING: transaksi sudah rollback, jadi aman diproses ulang.
    const n = await this.prisma.localSyncInbox.updateMany({ where: { status: 'PROCESSING' }, data: { status: 'PENDING' } });
    if (n.count) this.logger.warn(`${n.count} inbox PROCESSING dikembalikan ke PENDING`);
    await this.heartbeat();
  }

  @Interval(30_000)
  async heartbeat() {
    try {
      const res = await fetch(`${this.base}/api/hospitals/heartbeat`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ appVersion: process.env.APP_VERSION ?? 'v1.0.0' }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) this.logger.warn(`heartbeat ditolak central: HTTP ${res.status}`);
    } catch (e) {
      this.logger.warn(`heartbeat gagal: ${e instanceof Error ? e.message : e}`);
    }
  }

  /** Kirim ulang callback yang belum terkonfirmasi central (mis. central sempat down). */
  @Interval(5_000)
  async flushCallbacks() {
    if (this.flushing) return;
    this.flushing = true;
    try {
      const rows = await this.prisma.localSyncInbox.findMany({
        where: { status: { in: ['SUCCESS', 'FAILED'] }, callbackSentAt: null },
        orderBy: { id: 'asc' },
        take: 20,
        select: { id: true },
      });
      for (const r of rows) await this.sendCallback(r.id);
    } catch (e) {
      this.logger.warn(`flushCallbacks gagal: ${e instanceof Error ? e.message : e}`);
    } finally {
      this.flushing = false;
    }
  }

  /** Feedback ke central: HTTP status + pesan error (jika ada). */
  async sendCallback(inboxId: number): Promise<boolean> {
    const inbox = await this.prisma.localSyncInbox.findUnique({ where: { id: inboxId } });
    if (!inbox || inbox.callbackSentAt || !['SUCCESS', 'FAILED'].includes(inbox.status)) return true;

    try {
      let errorMessage = inbox.errorMessage ?? undefined;
      let errorDetail: Record<string, any> | undefined = undefined;

      if (errorMessage && errorMessage.startsWith('{')) {
        try {
          const parsed = JSON.parse(errorMessage);
          if (parsed && typeof parsed === 'object') {
            errorMessage = parsed.message ?? errorMessage;
            errorDetail = parsed.detail ?? undefined;
          }
        } catch {
          // Tetap gunakan string mentah jika bukan JSON valid
        }
      }

      const res = await fetch(`${this.base}/api/sync/callback`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          jobUuid: inbox.jobUuid,
          httpStatus: inbox.resultHttpStatus ?? (inbox.status === 'SUCCESS' ? 200 : 500),
          errorMessage,
          errorDetail,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // 404 = job sudah tidak ada di central, tidak perlu dicoba lagi
      if (res.ok || res.status === 404) {
        if (inbox.status === 'SUCCESS') {
          // AUTO-PURGE: Setelah menu sukses diterapkan dan Central mengonfirmasi callback,
          // hapus data inbox agar tabel selalu bersih dan hemat kapasitas penyimpanan.
          await this.prisma.localMenuBackup.deleteMany({ where: { batchCode: inbox.batchCode } });
          await this.prisma.localSyncInbox.delete({ where: { id: inbox.id } });
          this.logger.log(`Inbox ${inbox.batchCode} berhasil di-purge setelah callback sukses terkonfirmasi Central`);
        } else {
          // Untuk status FAILED, tandai callbackSentAt agar tetap bisa diinvestigasi di DB lokal
          await this.prisma.localSyncInbox.update({ where: { id: inbox.id }, data: { callbackSentAt: new Date() } });
        }
        return true;
      }
      this.logger.warn(`callback ${inbox.batchCode} ditolak: HTTP ${res.status}, akan dicoba lagi`);
    } catch (e) {
      this.logger.warn(`callback ${inbox.batchCode} gagal: ${e instanceof Error ? e.message : e}, akan dicoba lagi`);
    }
    return false;
  }

  async logLocal(entityId: string, actionType: string, message: string) {
    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'LOCAL_INBOX',
        entityId,
        hospitalCode: process.env.HOSPITAL_CODE,
        actionType,
        actorType: 'AGENT',
        actorIdentifier: 'rs-sync-agent',
        message,
      },
    });
  }
}
