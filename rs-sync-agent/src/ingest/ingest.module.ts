import { Module } from '@nestjs/common';
import { CentralAuthGuard } from '../common/central-auth.guard.js';
import { IngestController } from './ingest.controller.js';
import { IngestService } from './ingest.service.js';

@Module({ controllers: [IngestController], providers: [IngestService, CentralAuthGuard] })
export class IngestModule {}
