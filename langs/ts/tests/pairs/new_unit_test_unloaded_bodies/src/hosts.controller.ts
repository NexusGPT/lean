import { Body } from 'route-kit';
import type { HostsService } from './hosts.service';

export class HostsController {
  constructor(private readonly hosts: HostsService) {}

  @Body()
  check(host: string): string {
    if (host.length > 253) return 'too long';
    return this.hosts.allows(host.trim()) ? 'allowed' : 'refused';
  }
}
