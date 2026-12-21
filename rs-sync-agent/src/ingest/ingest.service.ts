import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { IngestDto } from './dto/ingest.dto.js';

@Injectable()
export class IngestService {
  constructor(private readonly prisma: PrismaService) {}

  /** Hanya menyimpan ke inbox. Pemrosesan dilakukan di background lokal (ProcessorService). */
  async ingest(dto: IngestDto) {
    const existing = await this.prisma.localSyncInbox.findUnique({ where: { batchCode: dto.batch_code } });

    if (existing) {
      // Retry dari central untuk batch yang sebelumnya GAGAL: proses ulang.
      if (existing.status === 'FAILED') {
        await this.prisma.localSyncInbox.update({
          where: { id: existing.id },
          data: {
            status: 'PENDING',
            jobUuid: dto.job_uuid,
            payloadJson: dto.payload as object[],
            retryCount: { increment: 1 },
            errorMessage: null,
            resultHttpStatus: null,
            callbackSentAt: null,
            processedAt: null,
          },
        });
        await this.log(existing.uuid, 'RETRY_TRIGGERED', `Batch ${dto.batch_code} diproses ulang atas permintaan central`);
        return { status: 'REQUEUED' };
      }
      // Sudah sukses tapi central belum menerima callback (mis. job di-dispatch ulang): kirim ulang callback.
      if (existing.status === 'SUCCESS') {
        await this.prisma.localSyncInbox.update({ where: { id: existing.id }, data: { callbackSentAt: null } });
        return { status: 'ALREADY_PROCESSED' };
      }
      return { status: 'ALREADY_RECEIVED' }; // PENDING / PROCESSING
    }

    try {
      const inbox = await this.prisma.localSyncInbox.create({
        data: {
          uuid: randomUUID(),
          batchCode: dto.batch_code,
          jobUuid: dto.job_uuid,
          versionTag: dto.version_tag,
          payloadJson: dto.payload as object[],
        },
      });
      await this.log(inbox.uuid, 'INGESTED', `Batch ${dto.batch_code} diterima (${dto.payload.length} item)`);
      return { status: 'ACCEPTED' };
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') return { status: 'ALREADY_RECEIVED' }; // request ganda bersamaan
      throw e;
    }
  }

  private log(entityId: string, actionType: string, message: string) {
    return this.prisma.systemLog.create({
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
