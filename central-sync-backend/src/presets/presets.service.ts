import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClonePresetDto, CreatePresetDto, PresetItemInputDto, UpdatePresetDto, UpgradePresetDto } from './dto/preset.dto.js';
import { bumpSemVer, compareVersions } from '../common/version.util.js';

type Tx = Prisma.TransactionClient;

@Injectable()
export class PresetsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Preset aktif + jumlah menu + status distribusi RS + status isLocked. */
  async findAll() {
    const rows = await this.prisma.menuPreset.findMany({
      where: { isActive: true },
      orderBy: { id: 'desc' },
      include: {
        _count: { select: { items: true, batches: true } },
        batches: {
          select: {
            id: true,
            jobs: {
              where: { status: 'SUCCESS' },
              select: { hospitalId: true },
            },
          },
        },
      },
    });

    return rows.map(({ _count, batches, ...p }) => {
      const hospitalIds = new Set<number>();
      for (const batch of batches) {
        for (const job of batch.jobs) {
          hospitalIds.add(job.hospitalId);
        }
      }
      return {
        ...p,
        itemCount: _count.items,
        isLocked: batches.length > 0, // Terkunci jika sudah pernah dipakai di batch distribusi
        distribution: {
          distributedHospitalCount: hospitalIds.size,
          isDistributed: hospitalIds.size > 0,
        },
      };
    });
  }

  /**
   * Detail preset + menu di dalamnya.
   * `name`, `path`, `icon` langsung dari MasterMenu katalog.
   * `parentCode` & `orderIndex` dari preset_menu_items.
   */
  async findOne(uuid: string) {
    const preset = await this.prisma.menuPreset.findUnique({
      where: { uuid },
      include: {
        _count: { select: { batches: true } },
        items: {
          orderBy: { orderIndex: 'asc' },
          include: { menu: true },
        },
      },
    });
    if (!preset) throw new NotFoundException('Preset tidak ditemukan');

    const { items, _count, ...rest } = preset;
    const isLocked = (_count?.batches ?? 0) > 0;
    return {
      ...rest,
      isLocked,
      items: items.map((i) => ({
        menuUuid: i.menu.uuid,
        menuCode: i.menu.menuCode,
        name: i.name || i.menu.name,
        path: i.path ?? i.menu.path,
        icon: i.icon ?? i.menu.icon,
        parentCode: i.parentCode,
        orderIndex: i.orderIndex,
        menuActive: i.menu.deletedAt === null,
      })),
    };
  }

  create(dto: CreatePresetDto, userUuid?: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await this.resolveMenus(tx, dto);
      const allPresets = await tx.menuPreset.findMany({ select: { version: true } });

      let targetVersion: string;
      if (allPresets.length === 0) {
        targetVersion = dto.version?.trim() || '1.0.0';
      } else {
        let highestVersion = '1.0.0';
        for (const p of allPresets) {
          if (p.version) {
            const cmp = compareVersions(p.version, highestVersion);
            if (cmp !== null && cmp > 0) highestVersion = p.version;
          }
        }

        if (!dto.version?.trim()) {
          targetVersion = bumpSemVer(highestVersion, 'MINOR');
        } else {
          targetVersion = dto.version.trim();
          const cmp = compareVersions(targetVersion, highestVersion);
          if (cmp === null) {
            throw new BadRequestException(`Format versi "${targetVersion}" tidak valid. Gunakan format SemVer (contoh: v2.2.0).`);
          }
          if (cmp <= 0) {
            throw new BadRequestException(
              `Versi preset (${targetVersion}) harus lebih tinggi dari versi tertinggi sistem saat ini (${highestVersion}). Disarankan: ${bumpSemVer(highestVersion, 'MINOR')}`,
            );
          }
        }
      }

      const preset = await tx.menuPreset.create({
        data: {
          uuid: randomUUID(),
          presetName: dto.presetName.trim(),
          version: targetVersion,
          description: dto.description?.trim() || null,
          createdBy: userUuid || null,
        },
      });
      await tx.presetMenuItem.createMany({ data: rows.map((r) => ({ presetId: preset.id, ...r })) });
      return { ...preset, itemCount: rows.length };
    });
  }

  /**
   * Cari versi tertinggi SemVer secara global di seluruh preset (termasuk yang tidak aktif / diarsipkan).
   */
  async getGlobalHighestVersion(tx?: Tx): Promise<string> {
    const client = tx ?? this.prisma;
    const allPresets = await client.menuPreset.findMany({
      select: { version: true },
    });
    if (!allPresets.length) return '1.0.0';

    let highest = '1.0.0';
    for (const p of allPresets) {
      if (p.version) {
        const cmp = compareVersions(p.version, highest);
        if (cmp !== null && cmp > 0) {
          highest = p.version;
        }
      }
    }
    return highest;
  }

  /**
   * Pratinjau nomor versi SemVer berikutnya berdasarkan versi global tertinggi sistem.
   */
  async previewNextVersion(uuid?: string) {
    const highestVersion = await this.getGlobalHighestVersion();
    let sourceVersion = highestVersion;

    if (uuid) {
      const source = await this.prisma.menuPreset.findUnique({
        where: { uuid },
        select: { id: true, presetName: true, version: true },
      });
      if (!source) throw new NotFoundException('Preset tidak ditemukan');
      sourceVersion = source.version;
    }

    return {
      sourceVersion,
      highestVersion,
      nextPatch: bumpSemVer(highestVersion, 'PATCH'),
      nextMinor: bumpSemVer(highestVersion, 'MINOR'),
      nextMajor: bumpSemVer(highestVersion, 'MAJOR'),
    };
  }

  /**
   * Kloning / Duplikasi preset sebagai basis preset baru dengan nomor versi SemVer yang dinaikkan.
   * Versi baru dihitung dari versi tertinggi global di sistem (Global Versioning).
   */
  async clone(sourceUuid: string, dto: ClonePresetDto, userUuid?: string) {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.menuPreset.findUnique({
        where: { uuid: sourceUuid },
        include: { items: true },
      });
      if (!source) throw new NotFoundException('Preset sumber tidak ditemukan');

      // Ambil versi tertinggi global di seluruh sistem
      const highestVersion = await this.getGlobalHighestVersion(tx);
      let nextVersion: string;

      if (dto.version?.trim()) {
        nextVersion = dto.version.trim();
        const cmp = compareVersions(nextVersion, highestVersion);
        if (cmp === null) {
          throw new BadRequestException(`Format versi "${nextVersion}" tidak valid. Gunakan format SemVer (contoh: v2.1.2).`);
        }
        if (cmp <= 0) {
          throw new BadRequestException(
            `Versi preset (${nextVersion}) harus lebih tinggi dari versi tertinggi sistem saat ini (${highestVersion}). Disarankan: ${bumpSemVer(highestVersion, dto.bumpType ?? 'PATCH')}`,
          );
        }
      } else {
        nextVersion = bumpSemVer(highestVersion, dto.bumpType ?? 'PATCH');
      }

      // Buat preset baru
      const newPreset = await tx.menuPreset.create({
        data: {
          uuid: randomUUID(),
          presetName: dto.presetName.trim(),
          version: nextVersion,
          description: dto.description !== undefined ? (dto.description.trim() || null) : source.description,
          basedOnPresetId: source.id,
          createdBy: userUuid || null,
        },
      });

      // Tentukan items yang disimpan: jika user mengcustom items saat kloning, gunakan itu; jika tidak, salin dari source
      if (dto.items && dto.items.length > 0) {
        const rows = await this.resolveMenus(tx, { items: dto.items });
        await tx.presetMenuItem.createMany({
          data: rows.map((r) => ({
            presetId: newPreset.id,
            menuId: r.menuId,
            name: r.name,
            path: r.path,
            icon: r.icon,
            parentCode: r.parentCode,
            orderIndex: r.orderIndex,
          })),
        });
        return { ...newPreset, itemCount: rows.length };
      } else if (source.items.length > 0) {
        await tx.presetMenuItem.createMany({
          data: source.items.map((item) => ({
            presetId: newPreset.id,
            menuId: item.menuId,
            name: item.name,
            path: item.path,
            icon: item.icon,
            parentCode: item.parentCode,
            orderIndex: item.orderIndex,
          })),
        });
        return { ...newPreset, itemCount: source.items.length };
      }

      return { ...newPreset, itemCount: 0 };
    });
  }

  update(uuid: string, dto: UpdatePresetDto) {
    return this.prisma.$transaction(async (tx) => {
      const preset = await tx.menuPreset.findUnique({
        where: { uuid },
        include: { _count: { select: { batches: true } } },
      });
      if (!preset) throw new NotFoundException('Preset tidak ditemukan');

      // Proteksi Immutable: Preset yang sudah didistribusikan tidak boleh diedit
      if ((preset._count?.batches ?? 0) > 0) {
        throw new ConflictException(
          'Preset ini sudah pernah didistribusikan ke Rumah Sakit dan terkunci demi integritas data. Silakan gunakan fitur Duplikat (Kloning) untuk membuat preset revisi baru.',
        );
      }

      if (dto.items || dto.menuUuids) {
        const rows = await this.resolveMenus(tx, dto);
        await tx.presetMenuItem.deleteMany({ where: { presetId: preset.id } });
        await tx.presetMenuItem.createMany({ data: rows.map((r) => ({ presetId: preset.id, ...r })) });
      }

      return tx.menuPreset.update({
        where: { id: preset.id },
        data: {
          presetName: dto.presetName?.trim(),
          version: dto.version?.trim(),
          description: dto.description === undefined ? undefined : dto.description.trim() || null,
          isActive: dto.isActive,
        },
      });
    });
  }

  /**
   * Stub upgrade: Dalam arsitektur katalog, menu selalu sinkron secara live dari master.
   */
  async upgrade(uuid: string, _dto: UpgradePresetDto = {}) {
    const preset = await this.prisma.menuPreset.findUnique({ where: { uuid } });
    if (!preset) throw new NotFoundException('Preset tidak ditemukan');
    return { upgraded: 0, skipped: [] };
  }

  /**
   * Preset diarsipkan (isActive=false), bukan dihapus.
   */
  async archive(uuid: string) {
    const preset = await this.prisma.menuPreset.findUnique({ where: { uuid } });
    if (!preset) throw new NotFoundException('Preset tidak ditemukan');
    await this.prisma.menuPreset.update({ where: { id: preset.id }, data: { isActive: false } });
    return { archived: true };
  }

  /**
   * Resolusi menu untuk preset:
   * Menghasilkan { menuId, parentCode, orderIndex }
   */
  private async resolveMenus(
    tx: Tx,
    input: { items?: PresetItemInputDto[]; menuUuids?: string[] },
  ) {
    const rawItems: { menuUuid: string; parentCode?: string | null; orderIndex?: number }[] = [];

    if (input.items && input.items.length > 0) {
      for (let i = 0; i < input.items.length; i++) {
        const item = input.items[i];
        rawItems.push({
          menuUuid: item.menuUuid,
          parentCode: item.parentCode === undefined ? null : item.parentCode,
          orderIndex: item.orderIndex ?? i,
        });
      }
    } else if (input.menuUuids && input.menuUuids.length > 0) {
      input.menuUuids.forEach((u, i) => {
        rawItems.push({ menuUuid: u, parentCode: null, orderIndex: i });
      });
    }

    if (!rawItems.length) {
      throw new BadRequestException('Pilih minimal satu menu untuk preset');
    }

    const uniqueUuids = Array.from(new Set(rawItems.map((r) => r.menuUuid)));
    const menus = await tx.masterMenu.findMany({
      where: { uuid: { in: uniqueUuids } },
      select: {
        id: true,
        uuid: true,
        menuCode: true,
        name: true,
        path: true,
        icon: true,
        deletedAt: true,
      },
    });

    if (menus.length !== uniqueUuids.length) {
      throw new BadRequestException('Sebagian menu tidak ditemukan');
    }
    const byUuid = new Map(menus.map((m) => [m.uuid, m]));

    const seenUuids = new Set<string>();
    const resolved: { menuId: number; name: string; path: string | null; icon: string | null; parentCode: string | null; orderIndex: number }[] = [];

    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      if (seenUuids.has(item.menuUuid)) continue;
      seenUuids.add(item.menuUuid);

      const m = byUuid.get(item.menuUuid)!;
      if (m.deletedAt) {
        throw new BadRequestException(`Menu ${m.menuCode} sudah nonaktif`);
      }

      resolved.push({
        menuId: m.id,
        name: m.name,
        path: m.path,
        icon: m.icon,
        parentCode: item.parentCode || null,
        orderIndex: item.orderIndex ?? i,
      });
    }

    return resolved;
  }
}
