import { Module } from '@nestjs/common';
import { MasterMenusController } from './master-menus.controller.js';
import { MasterMenusService } from './master-menus.service.js';

@Module({
  controllers: [MasterMenusController],
  providers: [MasterMenusService],
  exports: [MasterMenusService],
})
export class MasterMenusModule {}
