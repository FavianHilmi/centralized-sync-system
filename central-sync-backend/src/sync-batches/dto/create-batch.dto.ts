import { ArrayNotEmpty, IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateIf } from 'class-validator';

export class CreateBatchDto {
  @IsUUID('all')
  presetUuid: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  versionTag?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  targetVerNum?: number;

  @IsString()
  @MaxLength(50)
  minAppVersion: string;

  @IsIn(['ALL', 'SELECTIVE'])
  hospitalScope: 'ALL' | 'SELECTIVE';

  @ValidateIf((o) => o.hospitalScope === 'SELECTIVE')
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  hospitalUuids?: string[];

  // Deprecated/optional backward compatibility
  @IsOptional()
  @IsIn(['ALL', 'SELECTIVE'])
  menuScope?: 'ALL' | 'SELECTIVE';

  @IsOptional()
  @IsArray()
  menuUuids?: string[];
}
