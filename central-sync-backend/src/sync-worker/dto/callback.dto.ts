import { IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CallbackDto {
  @IsUUID('all')
  jobUuid: string;

  // HTTP status hasil eksekusi di RS lokal (2xx = sukses)
  @IsInt() @Min(100) @Max(599)
  httpStatus: number;

  @IsOptional() @IsString() @MaxLength(2000)
  errorMessage?: string;

  // Detail teknis error eksekusi lokal (T-053)
  @IsOptional() @IsObject()
  errorDetail?: Record<string, any>;
}
