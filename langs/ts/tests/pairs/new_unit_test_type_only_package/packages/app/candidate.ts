// (lane w9ew) the unit reads a field of a parameter whose class comes from another workspace package through `import type`,
// and asks the world through a package call the test stubs; the reach's entries are judged for such a case
import type { Query } from '@fx/types';
import { log } from 'pkg-log';

export function limitOf(q: Query): number {
  log(q.limit);
  return q.limit > 10 ? 10 : q.limit;
}
