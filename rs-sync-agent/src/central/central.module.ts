import { Module } from '@nestjs/common';
import { CentralService } from './central.service.js';

@Module({ providers: [CentralService], exports: [CentralService] })
export class CentralModule {}
