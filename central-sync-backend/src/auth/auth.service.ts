import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './password.util.js';
import { SessionService } from './session.service.js';

export interface AuthUser {
  id: number;
  uuid: string;
  name: string;
  email: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly session: SessionService,
  ) {}

  private readonly loginAttempts = new Map<string, { count: number; resetAt: number }>();

  private checkRateLimit(key: string): void {
    const now = Date.now();
    const entry = this.loginAttempts.get(key);
    if (entry && entry.resetAt > now) {
      if (entry.count >= 5) throw new UnauthorizedException('Terlalu banyak percobaan login, coba lagi nanti');
    } else {
      this.loginAttempts.set(key, { count: 0, resetAt: now + 60_000 });
    }
  }

  private recordFailure(key: string): void {
    const entry = this.loginAttempts.get(key);
    if (entry) entry.count += 1;
  }

  private clearAttempts(key: string): void {
    this.loginAttempts.delete(key);
  }

  async login(email: string, password: string, ip: string): Promise<{ token: string; user: AuthUser }> {
    const key = `${ip}:${email.toLowerCase()}`;
    this.checkRateLimit(key);

    const user = await this.prisma.user.findUnique({ where: { email } });
    // Pesan sama untuk "user tidak ada" dan "password salah" (jangan bocorkan).
    if (!user || !user.isActive) {
      this.recordFailure(key);
      throw new UnauthorizedException('Email atau password salah');
    }
    const ok = await verifyPassword(password, user.password);
    if (!ok) {
      this.recordFailure(key);
      throw new UnauthorizedException('Email atau password salah');
    }

    this.clearAttempts(key);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    const token = this.session.sign({ uuid: user.uuid, role: user.role, sv: user.sessionVersion });
    return {
      token,
      user: { id: user.id, uuid: user.uuid, name: user.name, email: user.email, role: user.role },
    };
  }

  async changePassword(uuid: string, newPassword: string): Promise<void> {
    const hash = await hashPassword(newPassword);
    await this.prisma.user.update({
      where: { uuid },
      data: { password: hash, sessionVersion: { increment: 1 } },
    });
  }

  async me(uuid: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({ where: { uuid } });
    if (!user || !user.isActive) return null;
    return { id: user.id, uuid: user.uuid, name: user.name, email: user.email, role: user.role };
  }
}
