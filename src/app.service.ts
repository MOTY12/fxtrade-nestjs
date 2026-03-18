import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo(): { name: string; database: string; docs: string } {
    return {
      name: 'FX Trading API',
      database: 'PostgreSQL',
      docs: '/docs',
    };
  }
}
