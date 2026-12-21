import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { Controller, Get } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { CentralModule } from './central/central.module.js';
import { IngestModule } from './ingest/ingest.module.js';
import { ProcessorModule } from './processor/processor.module.js';
import { LocalModule } from './local/local.module.js';
import { CleanupService } from './common/cleanup.service.js';

@Controller()
class HealthController {
  @Get('health')
  health() {
    return { status: 'ok', service: 'rs-sync-agent', hospital: process.env.HOSPITAL_CODE, time: new Date().toISOString() };
  }
}

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule, CentralModule, IngestModule, ProcessorModule, LocalModule],
  controllers: [HealthController],
  providers: [CleanupService],
})
export class AppModule {}
