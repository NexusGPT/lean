// (lane hs-newcode-load) a service class built under a package's decorator (as n8n's @Service), whose method reads a
// module constant set at load and calls a method of a repository handed in, whose class comes through `import type`
import type { Repository } from '@fx/orm';
import { Service } from 'pkg-di';

const UNITS = new Set(['s', 'ms']);

@Service()
export class Describer {
  constructor(private readonly repo: Repository) {}

  describe(unit: string): string {
    if (!UNITS.has(unit)) return 'unknown unit';
    return `${this.repo.find(unit)} in ${unit}`;
  }
}
