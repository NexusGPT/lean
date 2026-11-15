import { passFilter } from './filters';

export class HostsService {
  allows(host: string): boolean {
    return passFilter.allows(host);
  }

  resolver() {
    return passFilter.resolver();
  }
}
