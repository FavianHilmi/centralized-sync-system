import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, MaxLength, Min, ValidateNested } from 'class-validator';

export class PresetItemInputDto {
  @IsUUID('all')
  menuUuid: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  parentCode?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;
}

export class CreatePresetDto {
  @IsString()
  @MaxLength(150)
  presetName: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsArray()
  menuUuids?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PresetItemInputDto)
  items?: PresetItemInputDto[];
}

export class UpdatePresetDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  presetName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  menuUuids?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PresetItemInputDto)
  items?: PresetItemInputDto[];
}

export class ClonePresetDto {
  @IsString()
  @MaxLength(150)
  presetName: string;

  @IsOptional()
  @Matches(/^(PATCH|MINOR|MAJOR)$/)
  bumpType?: 'PATCH' | 'MINOR' | 'MAJOR';

  @IsOptional()
  @IsString()
  @MaxLength(20)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PresetItemInputDto)
  items?: PresetItemInputDto[];
}

export class UpgradePresetDto {
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  menuUuids?: string[];
}
