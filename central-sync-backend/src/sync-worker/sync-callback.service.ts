import { Injectable, NotFoundException } from '@nestjs/common';
import type { Hospital } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CallbackDto } from './dto/callback.dto.js';
import { sanitizeMessage } from '../common/log-sanitize.util.js';

@Injectable()
export class SyncCallbackService {
  constructor(private readonly prisma: PrismaService) {}

  /** Feedback real-time dari agent RS: HTTP status + error message hasil eksekusi lokal. */
  async handleCallback(hospital: Hospital, dto: CallbackDto) {
    const job = await this.prisma.syncJob.findUnique({ where: { uuid: dto.jobUuid } });
    // job harus milik RS yang memanggil
    if (!job || job.hospitalId !== hospital.id) throw new NotFoundException('Job tidak ditemukan');
    if (job.status === 'SUCCESS') return { status: 'ALREADY_SUCCESS' }; // idempotent

    const ok = dto.httpStatus >= 200 && dto.httpStatus < 300;
    const errorMessage = ok ? null : (dto.errorMessage ?? `RS melaporkan HTTP ${dto.httpStatus}`);

    await this.prisma.syncJob.update({
      where: { id: job.id },
      data: {
        status: ok ? 'SUCCESS' : 'FAILED',
        lastHttpStatus: dto.httpStatus,
        errorMessage,
        lockedAt: null,
        completedAt: new Date(),
      },
    });

    // T-053 (Strategi 2: Error-Only Forward):
    // Eksekusi sukses cukup tercatat di sync_jobs. Hanya eksekusi gagal yang diteruskan
    // ke system_logs bersama rincian teknis error lokal (payloadAfter) untuk investigasi insiden.
    if (!ok) {
      await this.prisma.systemLog.create({
        data: {
          uuid: randomUUID(),
          logEntity: 'SYNC_JOB',
          entityId: job.uuid,
          hospitalCode: hospital.hospitalCode,
          actionType: 'EXECUTE_FAILED',
          actorType: 'AGENT',
          actorIdentifier: hospital.hospitalCode,
          message: sanitizeMessage(errorMessage ?? `RS melaporkan HTTP ${dto.httpStatus}`, 500),
          payloadAfter: dto.errorDetail ?? undefined,
        },
      });
    }

    return { status: ok ? 'SUCCESS' : 'FAILED' };
  }
}
