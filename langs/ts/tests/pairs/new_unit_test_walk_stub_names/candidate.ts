// (lane hs-newcode-load) a service class built under a package's decorator (as n8n's @Service), whose method reads a module
// constant set at load and reaches a helper that names Date as a value (`instanceof`): the load asked the package, which
// the test stubs at load; the clock's global, named, is the writer's to stub by name (lane w9es)
import { Service } from 'pkg-di';

const UNITS = new Set(['s', 'ms']);

function kindOf(v: unknown): string {
  return v instanceof Date ? 'date' : typeof v;
}

@Service()
export class Describer {
  describe(v: unknown, unit: string): string {
    if (!UNITS.has(unit)) return 'unknown unit';
    return `${kindOf(v)} in ${unit}`;
  }
}
