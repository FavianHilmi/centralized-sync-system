import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { SyncBatchesService } from './sync-batches.service.js';
import { CreateBatchDto } from './dto/create-batch.dto.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';

@Controller('sync-batches')
export class SyncBatchesController {
  constructor(private readonly service: SyncBatchesService) {}

  @Post()
  @HttpCode(202)
  @Roles('ADMIN', 'OPERATOR')
  create(
    @Body() dto: CreateBatchDto,
    @CurrentUser() user: { uuid: string },
  ) {
    return this.service.createBatch(dto, user.uuid);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':uuid')
  findOne(@Param('uuid') uuid: string) {
    return this.service.findOne(uuid);
  }

  @Get(':uuid/jobs')
  jobs(
    @Param('uuid') uuid: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.findJobs(uuid, {
      status,
      page: Number(page) || 1,
      limit: Number(limit) || 20,
    });
  }

  @Get(':uuid/items')
  items(@Param('uuid') uuid: string) {
    return this.service.findItems(uuid);
  }

  @Get(':uuid/payload')
  payload(@Param('uuid') uuid: string) {
    return this.service.findPayload(uuid);
  }

  // "Kirim ulang": job FAILED + PENDING (dan INCOMPATIBLE bila diminta)
  @Post(':uuid/retry')
  @Roles('ADMIN', 'OPERATOR')
  retry(
    @Param('uuid') uuid: string,
    @CurrentUser() user: { uuid: string },
    @Query('includeIncompatible') includeIncompatible?: string,
  ) {
    return this.service.retryBatch(uuid, user.uuid, includeIncompatible === 'true');
  }

  // "Kirim ulang" satu job spesifik RS pada batch tertentu (T-040)
  @Post(':uuid/jobs/:jobUuid/retry')
  @Roles('ADMIN', 'OPERATOR')
  retryJob(
    @Param('uuid') uuid: string,
    @Param('jobUuid') jobUuid: string,
    @CurrentUser() user: { uuid: string },
    @Query('force') force?: string,
  ) {
    return this.service.retryJob(uuid, jobUuid, user.uuid, force === 'true');
  }
}
