// (lane w9cy, design/w9cy-environment-from-test-setup.md) a unit importing through an alias the package's vitest config
// declares (`resolve.alias: { '@lib': <dir>/lib }`, no tsconfig `paths`): the alias is the loader's resolution, as it is
// the runner's, so clamp is the repository's own code. Before, `@lib/clamp` was a recording fake and level (which calls
// it) differed from its candidate (which inlines it) on every input: a false WITNESS.
import { clamp } from '@lib/clamp';

export function level(n: number): number {
  return Math.min(Math.max(n, 0), 10) * 2;
}

export function levelOff(n: number): number {
  return Math.min(Math.max(n, 0), 9) * 2;
}
