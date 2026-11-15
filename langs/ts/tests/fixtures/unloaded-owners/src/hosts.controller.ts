// (lane q-bindings, design/unloaded-owners.md) the controller takes its service by its constructor's type only: the load
// links no file of the service. Three package constants compared in the unit's own body fill the draws' walk, which stops
// at the service's file (one it had not read); the writer's resumed walk reads on
import { LOCAL_HOST, ANY_HOST, NO_HOST } from 'route-kit';
import type { HostsService } from './hosts.service';

export class HostsController {
  constructor(private readonly hosts: HostsService) {}

  check(host: string): string {
    if (host === LOCAL_HOST) return 'local';
    if (host === ANY_HOST) return 'any';
    if (host === NO_HOST) return 'none';
    return this.hosts.allows(host) ? 'allowed' : 'refused';
  }

  // the helper's file linked by a dynamic import the unit runs: read by the resumed walk, its package stubbed
  async late(host: string): Promise<string> {
    if (host === LOCAL_HOST) return 'local';
    if (host === ANY_HOST) return 'any';
    if (host === NO_HOST) return 'none';
    const { tagOf } = await import('./tags');
    return this.hosts.allows(host) ? tagOf(host) : 'refused';
  }
}
