// (lane hs-newcode-load) the unit calls a method of a repository handed in, whose class (reached through `import type`)
// keeps a store on the global object; the unit asks the world through a package call the test stubs
import type { Repo } from '@fx/types';
import { log } from 'pkg-log';

export function statusOf(repo: Repo, name: string): string {
  log(name);
  if (name.length === 0) return 'empty';
  return repo.count(name) > 0 ? 'known' : 'new';
}

// the same unit's shape, but the class's method hands the global object on (the alias is not a trap use): refused
import type { Scoped } from '@fx/types';
export function whereOf(s: Scoped, name: string): string {
  log(name);
  if (name.length === 0) return 'empty';
  return s.where() === 'object' ? 'global' : 'local';
}
