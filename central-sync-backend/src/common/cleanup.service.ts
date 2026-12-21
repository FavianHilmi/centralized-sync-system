import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const LOG_RETENTION_DAYS = 90;

@Injectable()
export class CleanupService {
  private readonly logger = new Logger(CleanupService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Hapus log yang lebih lama dari LOG_RETENTION_DAYS. */
  async cleanupLogs(): Promise<{ deleted: number }> {
    const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.systemLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    if (count > 0) this.logger.log(`Dihapus ${count} log lama (sebelum ${cutoff.toISOString()})`);
    return { deleted: count };
  }
}