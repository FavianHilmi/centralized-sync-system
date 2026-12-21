import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu.dto.js';
import { sanitizeMessage } from '../common/log-sanitize.util.js';

export interface SkippedMenu {
  uuid: string;
  menuCode: string;
  reason: string;
}

@Injectable()
export class MasterMenusService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(includeInactive = false) {
    const menus = await this.prisma.masterMenu.findMany({
      where: includeInactive ? undefined : { deletedAt: null },
      include: {
        batchItems: {
          select: {
            batch: {
              select: {
                jobs: {
                  where: { status: 'SUCCESS' },
                  select: { hospitalId: true },
                },
              },
            },
          },
        },
      },
      orderBy: { menuCode: 'asc' },
    });

    return menus.map((m) => {
      const hospitalIds = new Set<number>();
      for (const item of m.batchItems) {
        for (const job of item.batch.jobs) {
          hospitalIds.add(job.hospitalId);
        }
      }
      const { batchItems, ...rest } = m;
      return {
        ...rest,
        distribution: {
          distributedHospitalCount: hospitalIds.size,
          isDistributed: hospitalIds.size > 0,
        },
      };
    });
  }

  async findOne(uuid: string) {
    const menu = await this.prisma.masterMenu.findUnique({
      where: { uuid },
    });
    if (!menu) throw new NotFoundException('Menu tidak ditemukan');
    return menu;
  }

  async findVersions(uuid: string) {
    await this.findOne(uuid);
    return [];
  }

  async create(dto: CreateMenuDto, userUuid: string) {
    const exists = await this.prisma.masterMenu.findUnique({ where: { menuCode: dto.menuCode } });
    if (exists) throw new ConflictException(`menu_code ${dto.menuCode} sudah ada`);

    const menu = await this.prisma.masterMenu.create({
      data: {
        uuid: randomUUID(),
        menuCode: dto.menuCode,
        name: dto.name,
        path: dto.path,
        icon: dto.icon,
        createdBy: userUuid,
      },
    });

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'MASTER_MENU',
        entityId: menu.uuid,
        actionType: 'MENU_CREATED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        payloadAfter: {
          menuCode: menu.menuCode,
          name: menu.name,
          path: menu.path,
          icon: menu.icon,
        },
        message: sanitizeMessage(`Menu baru dibuat di katalog: ${menu.menuCode} - ${menu.name}`),
      },
    });

    return menu;
  }

  async update(uuid: string, dto: UpdateMenuDto, userUuid: string) {
    const cur = await this.prisma.masterMenu.findUnique({ where: { uuid } });
    if (!cur) throw new NotFoundException('Menu tidak ditemukan');

    const updated = await this.prisma.masterMenu.update({
      where: { uuid },
      data: {
        name: dto.name ?? cur.name,
        path: dto.path === undefined ? cur.path : dto.path,
        icon: dto.icon === undefined ? cur.icon : dto.icon,
      },
    });

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'MASTER_MENU',
        entityId: cur.uuid,
        actionType: 'MENU_UPDATED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        payloadBefore: { name: cur.name, path: cur.path, icon: cur.icon },
        payloadAfter: { name: updated.name, path: updated.path, icon: updated.icon },
        message: sanitizeMessage(`Menu katalog ${cur.menuCode} diperbarui`),
      },
    });

    return updated;
  }

  async deactivate(uuid: string, userUuid: string) {
    const menu = await this.prisma.masterMenu.findUnique({ where: { uuid } });
    if (!menu) throw new NotFoundException('Menu tidak ditemukan');
    if (menu.deletedAt) throw new ConflictException(`Menu ${menu.menuCode} sudah dinonaktifkan`);

    const updated = await this.prisma.masterMenu.update({
      where: { id: menu.id },
      data: { deletedAt: new Date() },
    });

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'MASTER_MENU',
        entityId: menu.uuid,
        actionType: 'MENU_DEACTIVATED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        payloadBefore: { deletedAt: null },
        message: sanitizeMessage(`Menu katalog ${menu.menuCode} dinonaktifkan`),
      },
    });

    return updated;
  }

  async reactivate(uuid: string, userUuid: string) {
    const menu = await this.prisma.masterMenu.findUnique({ where: { uuid } });
    if (!menu) throw new NotFoundException('Menu tidak ditemukan');
    if (!menu.deletedAt) throw new ConflictException(`Menu ${menu.menuCode} sudah aktif`);

    const updated = await this.prisma.masterMenu.update({
      where: { id: menu.id },
      data: { deletedAt: null },
    });

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'MASTER_MENU',
        entityId: menu.uuid,
        actionType: 'MENU_REACTIVATED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        payloadBefore: { deletedAt: menu.deletedAt },
        message: sanitizeMessage(`Menu katalog ${menu.menuCode} diaktifkan kembali`),
      },
    });

    return updated;
  }

  async bulkDeactivate(uuids: string[], userUuid: string) {
    const all = await this.prisma.masterMenu.findMany({ where: { uuid: { in: uuids } } });
    const byUuid = new Map(all.map((m) => [m.uuid, m]));
    const skipped: SkippedMenu[] = [];
    const deactivated: typeof all = [];

    for (const uuid of uuids) {
      const menu = byUuid.get(uuid);
      if (!menu) {
        skipped.push({ uuid, menuCode: uuid.slice(0, 8), reason: 'tidak ditemukan' });
        continue;
      }
      if (menu.deletedAt) {
        skipped.push({ uuid, menuCode: menu.menuCode, reason: 'sudah dinonaktifkan' });
        continue;
      }

      const updated = await this.prisma.masterMenu.update({
        where: { id: menu.id },
        data: { deletedAt: new Date() },
      });
      deactivated.push(updated);
    }

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'MASTER_MENU',
        entityId: userUuid,
        actionType: 'MENU_BULK_DEACTIVATED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        message: sanitizeMessage(`${deactivated.length} menu dinonaktifkan, ${skipped.length} dilewati`),
      },
    });

    return { deactivated, skipped };
  }

  async bulkReactivate(uuids: string[], userUuid: string) {
    const all = await this.prisma.masterMenu.findMany({ where: { uuid: { in: uuids } } });
    const byUuid = new Map(all.map((m) => [m.uuid, m]));
    const skipped: SkippedMenu[] = [];
    const reactivated: typeof all = [];

    for (const uuid of uuids) {
      const menu = byUuid.get(uuid);
      if (!menu) {
        skipped.push({ uuid, menuCode: uuid.slice(0, 8), reason: 'tidak ditemukan' });
        continue;
      }
      if (!menu.deletedAt) {
        skipped.push({ uuid, menuCode: menu.menuCode, reason: 'sudah aktif' });
        continue;
      }

      const updated = await this.prisma.masterMenu.update({
        where: { id: menu.id },
        data: { deletedAt: null },
      });
      reactivated.push(updated);
    }

    await this.prisma.systemLog.create({
      data: {
        uuid: randomUUID(),
        logEntity: 'MASTER_MENU',
        entityId: userUuid,
        actionType: 'MENU_BULK_REACTIVATED',
        actorType: 'USER',
        actorIdentifier: userUuid,
        message: sanitizeMessage(`${reactivated.length} menu diaktifkan kembali, ${skipped.length} dilewati`),
      },
    });

    return { reactivated, skipped };
  }
}
