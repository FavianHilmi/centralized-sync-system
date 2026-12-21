import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto, ChangePasswordDto } from './dto/login.dto.js';
import { CurrentUser } from './current-user.decorator.js';
import { Public } from './public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: any, @Res({ passthrough: true }) res: Response) {
    const ip = req.ip ?? req.socket?.remoteAddress ?? '';
    const { token, user } = await this.auth.login(dto.email, dto.password, ip);
    const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? 12);
    res.cookie('central_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: ttlHours * 3600 * 1000,
    });
    return { user, token };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('central_session', { path: '/' });
    return;
  }

  @Get('me')
  async me(@CurrentUser() user: { uuid: string } | null) {
    if (!user) throw new UnauthorizedException('Belum login');
    const u = await this.auth.me(user.uuid);
    if (!u) throw new UnauthorizedException('Belum login');
    return u;
  }

  @Patch('password')
  async changePassword(@CurrentUser() user: { uuid: string } | null, @Body() dto: ChangePasswordDto) {
    if (!user) throw new UnauthorizedException('Belum login');
    await this.auth.changePassword(user.uuid, dto.newPassword);
    return { ok: true };
  }
}
