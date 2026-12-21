import { Module } from '@nestjs/common';
import { LocalController } from './local.controller.js';

@Module({ controllers: [LocalController] })
export class LocalModule {}
