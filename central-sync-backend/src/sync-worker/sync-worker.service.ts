import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { decrypt } from '../common/crypto.util.js';
import { sanitizeMessage } from '../common/log-sanitize.util.js';
import { compareVersions } from '../common/version.util.js';

const MAX_RETRY = 3; // 3x percobaan sebelum FAILED
const CLAIM_LIMIT = 10; // job per tick
const STALE_MINUTES = 10; // IN_PROGRESS tanpa callback > 10 menit dianggap menggantung
const REQUEST_TIMEOUT_MS = 10_000;

class DispatchError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function errMessage(e: unknown): string {
  if (e instanceof Error) {
    const code = (e as { cause?: { code?: string } }).cause?.code;
    return code ? `${e.message} (${code})` : e.message;
  }
  return String(e);
}

type JobWithRelations = NonNullable<
  Awaited<ReturnType<SyncWorkerService['loadJob']>>
>;

@Injectable()
export class SyncWorkerService implements OnModuleInit {
  private readonly logger = new Logger(SyncWorkerService.name);
  private ticking = false;
  private again = false;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    this.logger.log(
      'SyncWorker aktif (dispatch berbasis trigger: batch dibuat, retry, reaper, boot)',
    );
    // Backoff retry dijadwalkan dengan setTimeout di MEMORI. Kalau proses restart,
    // timer itu ikut mati -> next_retry_at yang tersisa sudah basi dan tidak
    // akan pernah dipicu. Bersihkan supaya job langsung dikirim.
    try {
      const reset = await this.prisma.syncJob.updateMany({
        where: { status: 'PENDING', nextRetryAt: { not: null } },
        data: { nextRetryAt: null },
      });
      if (reset.count) {
        this.logger.warn(
          `${reset.count} job PENDING dijadwal ulang (jadwal backoff lama sudah basi)`,
        );
      }
    } catch (e) {
      this.logger.error(`reset jadwal backoff gagal: ${errMessage(e)}`);
    }
    this.wake();
  }

  /** Dipanggil saat ada trigger: batch dibuat, retry manual, reaper, atau boot. */
  wake() {
    void this.tick();
  }

  async tick() {
    if (this.ticking) {
      this.again = true;
      return;
    }
    this.ticking = true;
    try {
      const claimed = await this.prisma.$queryRaw<{ id: number }[]>`
        UPDATE sync_jobs
        SET status = 'IN_PROGRESS',
            locked_at = (now() AT TIME ZONE 'UTC'),
            updated_at = (now() AT TIME ZONE 'UTC')
        WHERE id IN (
          SELECT id FROM sync_jobs
          WHERE status = 'PENDING'
            AND (next_retry_at IS NULL OR next_retry_at <= (now() AT TIME ZONE 'UTC'))
          ORDER BY id
          LIMIT 10
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id`;
      if (claimed.length) {
        await Promise.allSettled(claimed.map((j) => this.process(j.id)));
        if (claimed.length >= CLAIM_LIMIT) this.again = true;
      }
    } catch (e) {
      this.logger.error(`tick gagal: ${errMessage(e)}`);
    } finally {
      this.ticking = false;
      if (this.again) {
        this.again = false;
        setImmediate(() => this.wake());
      }
    }
  }

  /** Job IN_PROGRESS tanpa callback > 10 menit: kembalikan ke PENDING (atau FAILED jika jatah habis). */
  @Interval(60_000)
  async reapStale() {
    try {
      const cutoff = new Date(Date.now() - STALE_MINUTES * 60_000);
      const failed = await this.prisma.syncJob.updateMany({
        where: {
          status: 'IN_PROGRESS',
          lockedAt: { lt: cutoff },
          retryCount: { gte: MAX_RETRY - 1 },
        },
        data: {
          status: 'FAILED',
          errorMessage: `Tidak ada callback dari RS dalam ${STALE_MINUTES} menit`,
          lockedAt: null,
          completedAt: new Date(),
        },
      });
      const requeued = await this.prisma.syncJob.updateMany({
        where: { status: 'IN_PROGRESS', lockedAt: { lt: cutoff } },
        data: {
          status: 'PENDING',
          retryCount: { increment: 1 },
          nextRetryAt: null,
          lockedAt: null,
        },
      });
      if (failed.count || requeued.count) {
        this.logger.warn(
          `Reaper: ${requeued.count} job dikembalikan ke PENDING, ${failed.count} ditandai FAILED`,
        );
        // Job yang baru dikembalikan harus langsung dikirim, tidak menunggu trigger lain.
        if (requeued.count) this.wake();
      }
    } catch (e) {
      this.logger.error(`reapStale gagal: ${errMessage(e)}`);
    }
  }

  loadJob(id: number) {
    return this.prisma.syncJob.findUnique({
      where: { id },
      include: { batch: true, hospital: true },
    });
  }

  private async process(jobId: number) {
    const job = await this.loadJob(jobId);
    if (!job) return;
    const { batch, hospital } = job;

    if (!hospital.isActive) {
      return this.markTerminal(job, 'FAILED', 'RS nonaktif', 'EXECUTE_FAILED');
    }

    // Cek kompatibilitas: cukup ditandai, tidak ada auto-update (ditangani manual).
    const cmp = compareVersions(hospital.appVersion, batch.minAppVersion);
    if (cmp === null || cmp < 0) {
      const msg =
        cmp === null
          ? `Format versi tidak valid (RS: ${hospital.appVersion}, minimum: ${batch.minAppVersion})`
          : `Versi app RS ${hospital.appVersion} lebih rendah dari minimum ${batch.minAppVersion}`;
      return this.markTerminal(job, 'INCOMPATIBLE', msg, 'DISPATCH_SKIPPED');
    }

    let apiKey: string;
    try {
      apiKey = decrypt(hospital.apiKeyEncrypted);
    } catch (e) {
      return this.markTerminal(job, 'FAILED', errMessage(e), 'EXECUTE_FAILED');
    }

    try {
      const base = hospital.agentApiUrl.replace(/\/+$/, '');
      const res = await fetch(`${base}/sync/ingest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Idempotency-Key': batch.batchCode,
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          job_uuid: job.uuid,
          batch_code: batch.batchCode,
          version_tag: batch.versionTag,
          callback_url: `${process.env.CENTRAL_PUBLIC_URL ?? 'http://localhost:3000'}/sync/callback`,
          payload: batch.payloadJson,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok)
        throw new DispatchError(res.status, await this.readMessage(res));

      // Diterima RS (202). Status tetap IN_PROGRESS sampai callback hasil eksekusi lokal masuk.
      await this.prisma.syncJob.update({
        where: { id: job.id },
        data: {
          lastHttpStatus: res.status,
          dispatchedAt: new Date(),
          errorMessage: null,
        },
      });
      await this.log(
        job,
        'DISPATCHED',
        `Dikirim ke ${hospital.hospitalCode} (HTTP ${res.status})`,
      );
    } catch (e) {
      await this.handleFailure(job, e);
    }
  }

  private async handleFailure(job: JobWithRelations, e: unknown) {
    const retry = job.retryCount + 1;
    const exhausted = retry >= MAX_RETRY;
    const message = sanitizeMessage(errMessage(e), 500);

    await this.prisma.syncJob.update({
      where: { id: job.id },
      data: {
        retryCount: retry,
        status: exhausted ? 'FAILED' : 'PENDING',
        nextRetryAt: exhausted
          ? null
          : new Date(Date.now() + 2 ** retry * 10_000), // 20s, 40s
        lastHttpStatus: e instanceof DispatchError ? e.status : null,
        errorMessage: message,
        lockedAt: null,
        completedAt: exhausted ? new Date() : null,
      },
    });

    if (!exhausted) {
      setTimeout(() => this.wake(), 2 ** retry * 10_000 + 500);
    }

    await this.log(
      job,
      exhausted ? 'EXECUTE_FAILED' : 'RETRY_TRIGGERED',
      `${job.hospital.hospitalCode}: percobaan ${retry}/${MAX_RETRY} gagal: ${message}`,
    );
  }

  private async markTerminal(
    job: JobWithRelations,
    status: 'FAILED' | 'INCOMPATIBLE',
    message: string,
    action: string,
  ) {
    await this.prisma.syncJob.update({
      where: { id: job.id },
      data: {
        status,
        errorMessage: message,
        lockedAt: null,
        completedAt: new Date(),
      },
    });
    await this.log(
      job,
      action,
      `${job.hospital.hospitalCode}: ${status}: ${message}`,
    );
  }

  private async readMessage(res: Response): Promise<string> {
    const text = await res.text().catch(() => '');
    try {
      const j = JSON.parse(text);
      const raw = `HTTP ${res.status}: ${j.message ?? text.slice(0, 300)}`;
      return sanitizeMessage(raw);
    } catch {
      const raw = `HTTP ${res.status}: ${text.slice(0, 300)}`;
      return sanitizeMessage(raw);
    }
  }

  private async log(
    job: JobWithRelations,
    actionType: string,
    message: string,
  ) {
    try {
      await this.prisma.systemLog.create({
        data: {
          uuid: randomUUID(),
          logEntity: 'SYNC_JOB',
          entityId: job.uuid,
          actionType,
          actorType: 'SYSTEM',
          actorIdentifier: 'sync-worker',
          message,
        },
      });
    } catch (e) {
      this.logger.error(`gagal menulis system_logs: ${errMessage(e)}`);
    }
  }
}
