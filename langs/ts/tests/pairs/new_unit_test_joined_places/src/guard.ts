import { Body } from 'route-kit';
import { passFilter } from './filters';

export class Guard {
  constructor(private readonly prefix: string) {}

  @Body()
  allowed(host: string): boolean {
    return passFilter.allows(this.prefix + host.trim());
  }
}
