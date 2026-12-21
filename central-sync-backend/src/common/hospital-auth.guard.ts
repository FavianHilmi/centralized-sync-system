import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { decrypt } from './crypto.util.js';

const sha = (s: string) => createHash('sha256').update(s).digest();

/**
 * Autentikasi agent RS (heartbeat & callback).
 * Header: X-Hospital-Code: RS-001  +  Authorization: Bearer <apiKey>
 * Hasil: request.hospital berisi baris hospital.
 */
@Injectable()
export class HospitalAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const code = req.headers['x-hospital-code'];
    const auth: string | undefined = req.headers['authorization'];
    const token = auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
    if (typeof code !== 'string' || !token) throw new UnauthorizedException('Credential RS tidak lengkap');

    const hospital = await this.prisma.hospital.findUnique({ where: { hospitalCode: code } });
    if (!hospital || !hospital.isActive) throw new UnauthorizedException('RS tidak dikenal atau nonaktif');

    let key: string;
    try {
      key = decrypt(hospital.apiKeyEncrypted);
    } catch {
      throw new UnauthorizedException('Credential RS tidak valid di central');
    }
    if (!timingSafeEqual(sha(key), sha(token))) throw new UnauthorizedException('API key salah');

    req.hospital = hospital;
    return true;
  }
}
