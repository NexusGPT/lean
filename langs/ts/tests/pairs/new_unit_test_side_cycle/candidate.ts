// (lane w9g11, design/w9g11-side-copies.md) a new unit re-entered through a helper that imports its module back, on a path
// only the helper opens (its private token): a mutant copy of this file must be reached through the cycle too, else the
// inner frames run the unmutated code and the kill is lost
import { via, isInner } from './helper';

export function depth(n: number, mark?: object): number {
  if (!(n > 0 && n < 8)) return 0;
  if (isInner(mark)) return 1 + via(n - 1) * 2;
  return 1 + via(n - 1);
}
