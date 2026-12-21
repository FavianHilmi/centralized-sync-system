import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

const LOG_RETENTION_DAYS = 90;
const MAX_BACKUPS = 10;
const INBOX_PAYLOAD_RETENTION_DAYS = 30;

@Injectable()
export class CleanupService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CleanupService.name);

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    // Run cleanup on startup
    this.runCleanup().catch((e) => this.logger.warn(`cleanup gagal: ${e}`));
  }

  @Interval(24 * 60 * 60 * 1000) // daily
  async runCleanup() {
    await this.cleanupLogs();
    await this.cleanupBackups();
    await this.cleanupInboxPayload();
  }

  /** Hapus log yang lebih lama dari LOG_RETENTION_DAYS. */
  async cleanupLogs(): Promise<{ deleted: number }> {
    const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.systemLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    if (count > 0) this.logger.log(`Dihapus ${count} log lama`);
    return { deleted: count };
  }

  /** Batasi backup: hapus yang lebih lama dari MAX_BACKUPS terakhir. */
  async cleanupBackups(): Promise<{ deleted: number }> {
    const backups = await this.prisma.localMenuBackup.findMany({
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    if (backups.length <= MAX_BACKUPS) return { deleted: 0 };
    const toDelete = backups.slice(MAX_BACKUPS).map((b) => b.id);
    const { count } = await this.prisma.localMenuBackup.deleteMany({
      where: { id: { in: toDelete } },
    });
    if (count > 0) this.logger.log(`Dihapus ${count} backup lama (simpan ${MAX_BACKUPS} terakhir)`);
    return { deleted: count };
  }

  /** Null-kan payload di inbox SUCCESS yang callback-nya sudah terkonfirmasi. */
  async cleanupInboxPayload(): Promise<{ updated: number }> {
    const cutoff = new Date(Date.now() - INBOX_PAYLOAD_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.localSyncInbox.updateMany({
      where: {
        status: 'SUCCESS',
        callbackSentAt: { not: null },
        processedAt: { lt: cutoff },
      },
      data: { payloadJson: Prisma.JsonNull },
    });
    if (count > 0) this.logger.log(`Dinull-kan payload ${count} inbox lama`);
    return { updated: count };
  }
}