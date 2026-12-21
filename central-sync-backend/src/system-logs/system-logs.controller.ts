import { Controller, Get, Query } from '@nestjs/common';
import { QuerySystemLogsDto } from './dto/query-system-logs.dto.js';
import { SystemLogsService } from './system-logs.service.js';

@Controller('system-logs')
export class SystemLogsController {
  constructor(private readonly service: SystemLogsService) {}

  @Get()
  list(@Query() q: QuerySystemLogsDto) {
    return this.service.list(q);
  }

  /** Nilai unik log_entity & action_type untuk dropdown filter. */
  @Get('actions')
  actions() {
    return this.service.distinctValues();
  }
}
