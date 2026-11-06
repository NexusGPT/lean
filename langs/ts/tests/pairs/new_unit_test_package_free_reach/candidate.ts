// (lane w9ek rule 2) a unit whose file imports only the repository's own modules (no package the load links as a fake)
// and whose load asks the world nothing a stub must answer: the static reach is not walked, the case's trace judges it
import { tally } from './chain';

export function total(xs: number[]): number {
  return tally(xs) + 1;
}
