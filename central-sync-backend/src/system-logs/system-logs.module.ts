import { Module } from '@nestjs/common';
import { SystemLogsController } from './system-logs.controller.js';
import { SystemLogsService } from './system-logs.service.js';

@Module({
  controllers: [SystemLogsController],
  providers: [SystemLogsService],
  exports: [SystemLogsService],
})
export class SystemLogsModule {}
