// a service no load of the controller evaluates: what its methods read never happens in a case
import { tagOf } from './tags';

export class HostsService {
  allows(host: string): boolean {
    return tagOf(host).length > 0;
  }
}
