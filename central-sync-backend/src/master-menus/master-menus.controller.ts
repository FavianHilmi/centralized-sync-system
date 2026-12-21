import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { MasterMenusService } from './master-menus.service.js';
import { BulkMenuActionDto, CreateMenuDto, UpdateMenuDto } from './dto/menu.dto.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';

@Controller('master-menus')
export class MasterMenusController {
  constructor(private readonly service: MasterMenusService) {}

  // ?includeInactive=true -> ikut menampilkan menu yang dinonaktifkan (soft delete)
  @Get()
  findAll(@Query('includeInactive') includeInactive?: string) {
    return this.service.findAll(includeInactive === 'true');
  }

  @Get(':uuid')
  findOne(@Param('uuid') uuid: string) {
    return this.service.findOne(uuid);
  }

  @Get(':uuid/versions')
  versions(@Param('uuid') uuid: string) {
    return this.service.findVersions(uuid);
  }

  @Post()
  @Roles('ADMIN', 'OPERATOR')
  create(@Body() dto: CreateMenuDto, @CurrentUser() user: { uuid: string }) {
    return this.service.create(dto, user.uuid);
  }

  @Patch(':uuid')
  @Roles('ADMIN', 'OPERATOR')
  update(@Param('uuid') uuid: string, @Body() dto: UpdateMenuDto, @CurrentUser() user: { uuid: string }) {
    return this.service.update(uuid, dto, user.uuid);
  }

  // Soft delete: menu dinonaktifkan
  @Delete(':uuid')
  @Roles('ADMIN', 'OPERATOR')
  deactivate(@Param('uuid') uuid: string, @CurrentUser() user: { uuid: string }) {
    return this.service.deactivate(uuid, user.uuid);
  }

  // Aktifkan kembali menu yang dinonaktifkan
  @Post(':uuid/reactivate')
  @Roles('ADMIN', 'OPERATOR')
  reactivate(@Param('uuid') uuid: string, @CurrentUser() user: { uuid: string }) {
    return this.service.reactivate(uuid, user.uuid);
  }

  // Aksi massal (multi-select di UI)
  @Post('bulk-deactivate')
  @Roles('ADMIN', 'OPERATOR')
  bulkDeactivate(@Body() dto: BulkMenuActionDto, @CurrentUser() user: { uuid: string }) {
    return this.service.bulkDeactivate(dto.uuids, user.uuid);
  }

  @Post('bulk-reactivate')
  @Roles('ADMIN', 'OPERATOR')
  bulkReactivate(@Body() dto: BulkMenuActionDto, @CurrentUser() user: { uuid: string }) {
    return this.service.bulkReactivate(dto.uuids, user.uuid);
  }
}
