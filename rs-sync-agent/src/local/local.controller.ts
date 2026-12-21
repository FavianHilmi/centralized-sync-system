import { Body, ConflictException, Controller, Get, Post } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service.js';
import { ApiTags } from '@nestjs/swagger';

export class CreateRoleDto {
  @IsString() @MaxLength(100)
  roleName: string;

  @IsOptional() @IsString() @MaxLength(255)
  description?: string;
}

/** Endpoint bantu untuk memeriksa hasil sinkronisasi di DB lokal. */
@ApiTags('Local (pengecekan hasil sync)')
@Controller('local')
export class LocalController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('menus')
  menus() {
    return this.prisma.localMasterMenu.findMany({ orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }] });
  }

  @Get('inbox')
  inbox() {
    return this.prisma.localSyncInbox.findMany({ orderBy: { id: 'desc' }, take: 50, omit: { payloadJson: true } });
  }

  @Get('backups')
  backups() {
    return this.prisma.localMenuBackup.findMany({
      orderBy: { id: 'desc' },
      take: 20,
      omit: { snapshotMenuJson: true, snapshotPermissionJson: true },
    });
  }

  /** Log lokal agent (mis. pencatatan guard downgrade). */
  @Get('logs')
  logs() {
    return this.prisma.systemLog.findMany({ orderBy: { id: 'desc' }, take: 50 });
  }

  @Get('roles')
  roles() {
    return this.prisma.localRole.findMany({ include: { _count: { select: { permissions: true } } } });
  }

  @Post('roles')
  async createRole(@Body() dto: CreateRoleDto) {
    const exists = await this.prisma.localRole.findUnique({ where: { roleName: dto.roleName } });
    if (exists) throw new ConflictException('Role sudah ada');
    return this.prisma.localRole.create({ data: dto });
  }
}
