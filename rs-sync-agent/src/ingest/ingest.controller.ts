import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { CentralAuthGuard } from '../common/central-auth.guard.js';
import { IngestService } from './ingest.service.js';
import { IngestDto } from './dto/ingest.dto.js';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Ingest (dipanggil central)')
@ApiBearerAuth()
@Controller('sync')
export class IngestController {
  constructor(private readonly service: IngestService) {}

  // Dipanggil sync-worker central. 202 = tersimpan di inbox, hasil eksekusi dilaporkan lewat callback.
  @Post('ingest')
  @HttpCode(202)
  @UseGuards(CentralAuthGuard)
  ingest(@Body() dto: IngestDto) {
    return this.service.ingest(dto);
  }
}
