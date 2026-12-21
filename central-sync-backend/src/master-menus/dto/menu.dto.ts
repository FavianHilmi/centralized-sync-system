import { ArrayNotEmpty, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateMenuDto {
  @IsString()
  @MaxLength(50)
  menuCode: string;

  @IsString()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  path?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string;
}

export class UpdateMenuDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  path?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string | null;
}

/** Aksi massal (bulk): nonaktifkan/aktifkan kembali beberapa menu sekaligus. */
export class BulkMenuActionDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  uuids: string[];
}
