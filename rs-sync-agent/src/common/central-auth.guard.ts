import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'crypto';

const sha = (s: string) => createHash('sha256').update(s).digest();

@Injectable()
export class CentralAuthGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const key = process.env.AGENT_API_KEY;
    if (!key) throw new UnauthorizedException('AGENT_API_KEY belum diset di agent');
    const auth: string | undefined = ctx.switchToHttp().getRequest().headers['authorization'];
    const token = auth?.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!timingSafeEqual(sha(key), sha(token))) throw new UnauthorizedException('Credential salah');
    return true;
  }
}
