import { ArrayNotEmpty, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class IngestDto {
  @IsUUID('all')
  job_uuid: string;

  @IsString() @MaxLength(100)
  batch_code: string;

  @IsString() @MaxLength(50)
  version_tag: string;

  // Diabaikan: agent memakai CENTRAL_URL dari konfigurasinya sendiri (mencegah SSRF)
  @IsOptional() @IsString()
  callback_url?: string;

  @IsArray() @ArrayNotEmpty()
  payload: unknown[];
}
