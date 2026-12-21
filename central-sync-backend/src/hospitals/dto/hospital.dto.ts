import { IsBoolean, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class CreateHospitalDto {
  @IsString() @MaxLength(50)
  hospitalCode: string;

  @IsString() @MaxLength(150)
  hospitalName: string;

  @IsOptional() @IsString() @MaxLength(100)
  region?: string;

  @IsString() @MaxLength(50)
  appVersion: string;

  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] }) @MaxLength(255)
  agentApiUrl: string;

  // encrypt sebelum disave; dipakai central buat call agent DAN agent untuk call central
  @IsString() @MinLength(16) @MaxLength(100)
  apiKey: string;
}

export class UpdateHospitalDto {
  @IsOptional() @IsString() @MaxLength(150)
  hospitalName?: string;

  @IsOptional() @IsString() @MaxLength(100)
  region?: string;

  @IsOptional() @IsString() @MaxLength(50)
  appVersion?: string;

  @IsOptional() @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] }) @MaxLength(255)
  agentApiUrl?: string;

  @IsOptional() @IsString() @MinLength(16) @MaxLength(100)
  apiKey?: string;

  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class HeartbeatDto {
  @IsString() @MaxLength(50)
  appVersion: string;
}
