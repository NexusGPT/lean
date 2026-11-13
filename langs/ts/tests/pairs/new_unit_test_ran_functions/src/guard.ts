import { Body } from 'route-kit';
import { passFilter } from './filters';

export class Guard {
  @Body()
  allowed(host: string): boolean {
    return passFilter.allows(host.trim());
  }

  @Body()
  resolverName(): string {
    return passFilter.resolver().name;
  }
}
