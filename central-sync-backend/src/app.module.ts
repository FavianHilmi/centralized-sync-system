import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { MasterMenusModule } from './master-menus/master-menus.module.js';
import { SyncBatchesModule } from './sync-batches/sync-batches.module.js';
import { HospitalsModule } from './hospitals/hospitals.module.js';
import { SyncWorkerModule } from './sync-worker/sync-worker.module.js';
import { PresetsModule } from './presets/presets.module.js';
import { SystemLogsModule } from './system-logs/system-logs.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SessionGuard } from './auth/session.guard.js';
import { RolesGuard } from './auth/roles.guard.js';
import { CleanupService } from './common/cleanup.service.js';
import { CleanupController } from './common/cleanup.controller.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    MasterMenusModule,
    SyncBatchesModule,
    HospitalsModule,
    SyncWorkerModule,
    PresetsModule,
    SystemLogsModule,
  ],
  controllers: [AppController, CleanupController],
  providers: [
    AppService,
    CleanupService,
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}