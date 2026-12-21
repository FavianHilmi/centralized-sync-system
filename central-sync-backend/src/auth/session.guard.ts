import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './public.decorator.js';
import { SessionService } from './session.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { readCookie } from './cookie.util.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly session: SessionService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const cookieToken = readCookie(req.headers?.cookie, 'central_session');
    const authHeader = req.headers?.authorization;
    const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const token = cookieToken || bearerToken;

    if (!token) throw new UnauthorizedException('Belum login');

    const payload = this.session.verify(token);
    if (!payload) throw new UnauthorizedException('Sesi tidak valid atau kadaluarsa');

    const user = await this.prisma.user.findUnique({ where: { uuid: payload.uuid } });
    if (!user || !user.isActive) throw new UnauthorizedException('Pengguna tidak aktif');
    if (user.sessionVersion !== payload.sv) throw new UnauthorizedException('Sesi sudah tidak berlaku');

    req.user = { id: user.id, uuid: user.uuid, name: user.name, email: user.email, role: user.role };
    return true;
  }
}
