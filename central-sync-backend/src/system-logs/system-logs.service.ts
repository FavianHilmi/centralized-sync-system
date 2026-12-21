import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { QuerySystemLogsDto } from './dto/query-system-logs.dto.js';
import { sanitizeMessage } from '../common/log-sanitize.util.js';
/**
 * Pembaca jejak audit `system_logs` (FO-5).
 * Tabelnya sudah ada dan terisi; bagian yang belum ada adalah antarmukanya.
 * Read-only: log tidak boleh diubah atau dihapus dari UI.
 */
@Injectable()
export class SystemLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: QuerySystemLogsDto) {
    const limit = Math.min(Math.max(q.limit ?? 50, 1), 200);
    const page = Math.max(q.page ?? 1, 1);

    const where: Prisma.SystemLogWhereInput = {
      ...(q.entity ? { logEntity: q.entity } : {}),
      ...(q.action ? { actionType: q.action } : {}),
      ...(q.hospitalCode ? { hospitalCode: q.hospitalCode } : {}),
      ...(q.actorType ? { actorType: q.actorType } : {}),
      ...(q.q ? { message: { contains: q.q, mode: 'insensitive' } } : {}),
      ...this.dateRange(q.from, q.to),
    };

    const [total, data] = await this.prisma.$transaction([
      this.prisma.systemLog.count({ where }),
      this.prisma.systemLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const sanitizedData = data.map((log) => ({
      ...log,
      message: log.message ? sanitizeMessage(log.message) : log.message,
    }));

    return { total, page, limit, data: sanitizedData };
  }

  async distinctValues() {
    const [entities, actions] = await Promise.all([
      this.prisma.systemLog.findMany({
        distinct: ['logEntity'],
        select: { logEntity: true },
        orderBy: { logEntity: 'asc' },
      }),
      this.prisma.systemLog.findMany({
        distinct: ['actionType'],
        select: { actionType: true },
        orderBy: { actionType: 'asc' },
      }),
    ]);
    return {
      entities: entities.map((e) => e.logEntity),
      actions: actions.map((a) => a.actionType),
    };
  }

  private dateRange(from?: string, to?: string): Prisma.SystemLogWhereInput {
    if (!from && !to) return {};
    const createdAt: Prisma.DateTimeFilter = {};
    if (from) createdAt.gte = this.parseDate(from, false);
    if (to) createdAt.lte = this.parseDate(to, true);
    return { createdAt };
  }

  /**
   * Tanggal polos ("2026-10-22") berarti rentang **UTC** satu hari penuh:
   * dari 00:00:00 sampai 23:59:59.999 UTC. Ini sesuai dengan cara data waktu
   * disimpan di database (semua kolom waktu = UTC).
   * String yang sudah berisi waktu/ISO diparse apa adanya.
   */
  private parseDate(value: string, endOfDay: boolean): Date {
    const plain = /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
    const d = plain
      ? (() => {
          const [y, m, day] = value.trim().split('-').map(Number);
          return new Date(
            Date.UTC(y, m - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0),
          );
        })()
      : new Date(value);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException(`Parameter ${endOfDay ? 'to' : 'from'} tidak valid`);
    }
    return d;
  }
}
