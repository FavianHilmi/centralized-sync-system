import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { PresetsService } from './presets.service.js';
import { ClonePresetDto, CreatePresetDto, UpdatePresetDto, UpgradePresetDto } from './dto/preset.dto.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';

@Controller('presets')
export class PresetsController {
  constructor(private readonly service: PresetsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('next-version')
  previewGlobalNextVersion() {
    return this.service.previewNextVersion();
  }

  @Get(':uuid/next-version')
  previewNextVersion(@Param('uuid') uuid: string) {
    return this.service.previewNextVersion(uuid);
  }

  @Get(':uuid')
  findOne(@Param('uuid') uuid: string) {
    return this.service.findOne(uuid);
  }

  @Post()
  @Roles('ADMIN', 'OPERATOR')
  create(@Body() dto: CreatePresetDto, @CurrentUser() user: { uuid: string }) {
    return this.service.create(dto, user.uuid);
  }

  @Post(':uuid/clone')
  @Roles('ADMIN', 'OPERATOR')
  clone(@Param('uuid') uuid: string, @Body() dto: ClonePresetDto, @CurrentUser() user: { uuid: string }) {
    return this.service.clone(uuid, dto, user.uuid);
  }

  @Patch(':uuid')
  @Roles('ADMIN', 'OPERATOR')
  update(@Param('uuid') uuid: string, @Body() dto: UpdatePresetDto) {
    return this.service.update(uuid, dto);
  }

  // Naikkan versi terkunci preset ke versi menu terbaru
  @Post(':uuid/upgrade')
  @Roles('ADMIN', 'OPERATOR')
  upgrade(@Param('uuid') uuid: string, @Body() dto: UpgradePresetDto) {
    return this.service.upgrade(uuid, dto);
  }

  // Arsipkan (soft delete)
  @Delete(':uuid')
  @Roles('ADMIN', 'OPERATOR')
  archive(@Param('uuid') uuid: string) {
    return this.service.archive(uuid);
  }
}
