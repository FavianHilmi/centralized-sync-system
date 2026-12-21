import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Filter untuk daftar log aktivitas (FO-5). */
export class QuerySystemLogsDto {
  /** log_entity: SYNC_BATCH / SYNC_JOB / MASTER_MENU / ... */
  @IsOptional() @IsString() @MaxLength(50)
  entity?: string;

  /** action_type: BATCH_CREATED / RETRY_TRIGGERED / MENU_DEACTIVATED / ... */
  @IsOptional() @IsString() @MaxLength(50)
  action?: string;

  @IsOptional() @IsString() @MaxLength(50)
  hospitalCode?: string;

  /** USER / SYSTEM / AGENT */
  @IsOptional() @IsString() @MaxLength(20)
  actorType?: string;

  /** Cari di kolom message. */
  @IsOptional() @IsString() @MaxLength(200)
  q?: string;

  /** Batas bawah created_at (ISO). */
  @IsOptional() @IsString()
  from?: string;

  /** Batas atas created_at (ISO). */
  @IsOptional() @IsString()
  to?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200)
  limit?: number;
}
