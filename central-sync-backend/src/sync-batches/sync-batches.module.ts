import { Module } from '@nestjs/common';
import { SyncWorkerModule } from '../sync-worker/sync-worker.module.js';
import { SyncBatchesController } from './sync-batches.controller.js';
import { SyncBatchesService } from './sync-batches.service.js';

@Module({
  imports: [SyncWorkerModule],
  controllers: [SyncBatchesController],
  providers: [SyncBatchesService],
  exports: [SyncBatchesService],
})
export class SyncBatchesModule {}
