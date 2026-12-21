import { Module } from '@nestjs/common';
import { HospitalAuthGuard } from '../common/hospital-auth.guard.js';
import { SyncCallbackController } from './sync-callback.controller.js';
import { SyncCallbackService } from './sync-callback.service.js';
import { SyncWorkerService } from './sync-worker.service.js';

@Module({
  controllers: [SyncCallbackController],
  providers: [SyncWorkerService, SyncCallbackService, HospitalAuthGuard],
  exports: [SyncWorkerService],
})
export class SyncWorkerModule {}
