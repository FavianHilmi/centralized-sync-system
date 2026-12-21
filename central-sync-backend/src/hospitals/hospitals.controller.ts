import { Body, Controller, Get, HttpCode, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Hospital } from '@prisma/client';
import { HospitalAuthGuard } from '../common/hospital-auth.guard.js';
import { HospitalsService } from './hospitals.service.js';
import { CreateHospitalDto, HeartbeatDto, UpdateHospitalDto } from './dto/hospital.dto.js';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';

@Controller('hospitals')
export class HospitalsController {
  constructor(private readonly service: HospitalsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':uuid')
  findOne(@Param('uuid') uuid: string) {
    return this.service.findOne(uuid);
  }

  @Get(':uuid/menus')
  getHospitalMenus(@Param('uuid') uuid: string) {
    return this.service.getHospitalMenus(uuid);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateHospitalDto) {
    return this.service.create(dto);
  }

  @Patch(':uuid')
  @Roles('ADMIN')
  update(@Param('uuid') uuid: string, @Body() dto: UpdateHospitalDto) {
    return this.service.update(uuid, dto);
  }

  // Dipanggil agent RS (bukan user). Header: X-Hospital-Code + Authorization: Bearer <apiKey>
  @Public()
  @Post('heartbeat')
  @HttpCode(200)
  @UseGuards(HospitalAuthGuard)
  heartbeat(@Req() req: { hospital: Hospital }, @Body() dto: HeartbeatDto) {
    return this.service.heartbeat(req.hospital, dto);
  }
}
