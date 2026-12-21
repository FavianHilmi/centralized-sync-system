import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class SessionService {
  constructor(private readonly jwt: JwtService) {}

  sign(payload: { uuid: string; role: string; sv: number }): string {
    const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? 12);
    return this.jwt.sign({ uuid: payload.uuid, role: payload.role, sv: payload.sv }, { expiresIn: `${ttlHours}h` });
  }

  verify(token: string): { uuid: string; role: string; sv: number } | null {
    try {
      const p = this.jwt.verify<{ uuid: string; role: string; sv: number }>(token);
      if (!p?.uuid || !p?.role || typeof p.sv !== 'number') return null;
      return p;
    } catch {
      return null;
    }
  }
}
