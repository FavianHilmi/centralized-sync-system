import { Module } from '@nestjs/common';
import { CentralModule } from '../central/central.module.js';
import { ProcessorService } from './processor.service.js';

@Module({ imports: [CentralModule], providers: [ProcessorService] })
export class ProcessorModule {}
