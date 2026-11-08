// (lane hs-proposed-runs) units whose test mocks packages the checkout lacks: @acme/di answers a call at load (stubbed at
// load with handles), store-kit answers a call (a mock function); @acme/remote is imported beside them and never on a unit's
// path. A module mock replaces the package for every importer of the run's graph: where the packages are installed,
// @acme/remote imports names of @acme/di and store-kit that no file of lean's graph binds
import { reservedOf, Service } from '@acme/di';
import { remoteFor } from '@acme/remote';
import { countOf } from 'store-kit';

const RESERVED = reservedOf('queue'); // set at load by a package call

@Service()
export class Queue {
  private readonly items: string[] = [];

  push(item: string): number {
    if (item.trim().length === 0) {
      throw new Error('empty item');
    }
    if (item === RESERVED) {
      throw new Error('reserved item');
    }
    this.items.push(item.trim());
    return this.items.length;
  }

  remote(url: string) {
    return remoteFor(url);
  }
}

export function sizeLabel(key: string): string {
  const n = countOf(key);
  return n > 10 ? `${key}: many` : `${key}: few`;
}
