import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  health() {
    return { status: 'ok', service: 'central-sync-backend', time: new Date().toISOString() };
  }
}
