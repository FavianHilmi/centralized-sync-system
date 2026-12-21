import { Controller, Post, UseGuards } from '@nestjs/common';
import { CleanupService } from './cleanup.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('cleanup')
export class CleanupController {
  constructor(private readonly service: CleanupService) {}

  @Post('logs')
  async cleanupLogs() {
    return this.service.cleanupLogs();
  }
}