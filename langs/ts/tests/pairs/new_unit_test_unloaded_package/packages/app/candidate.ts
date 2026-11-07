// (lane hs-newcode-load) the unit calls a method of a parameter whose class comes from another workspace package through
// `import type`, and asks the world through a package call the test stubs
import type { Body } from '@fx/types';
import { log } from 'pkg-log';

export function labelOf(b: Body, name: string): string {
  log(name);
  if (name.length === 0) return 'unnamed';
  return b.isEmpty() ? `${name}: empty` : `${name}: filled`;
}
