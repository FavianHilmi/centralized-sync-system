import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import type { Hospital } from '@prisma/client';
import { HospitalAuthGuard } from '../common/hospital-auth.guard.js';
import { SyncCallbackService } from './sync-callback.service.js';
import { CallbackDto } from './dto/callback.dto.js';
import { Public } from '../auth/public.decorator.js';

@Controller('sync')
export class SyncCallbackController {
  constructor(private readonly service: SyncCallbackService) {}

  // Dipanggil agent RS. Header: X-Hospital-Code + Authorization: Bearer <apiKey>
  @Public()
  @Post('callback')
  @HttpCode(200)
  @UseGuards(HospitalAuthGuard)
  callback(@Req() req: { hospital: Hospital }, @Body() dto: CallbackDto) {
    return this.service.handleCallback(req.hospital, dto);
  }
}
