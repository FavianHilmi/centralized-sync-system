import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionService } from './session.service.js';
import { SessionGuard } from './session.guard.js';
import { RolesGuard } from './roles.guard.js';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.AUTH_SECRET || 'dev-insecure-secret-change-me',
      signOptions: { expiresIn: '12h' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionService, SessionGuard, RolesGuard],
  exports: [AuthService, SessionService, SessionGuard, RolesGuard],
})
export class AuthModule {}
