import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { Public } from './common/decorators';

@Controller()
export class AppController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  /** Public health check for load balancers / uptime monitors. */
  @Public()
  @Get('health')
  health() {
    const state = this.connection?.readyState ?? 0;
    const states: Record<number, string> = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
    return {
      status: state === 1 ? 'ok' : 'degraded',
      mongo: states[state] || 'unknown',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
