// (lane hs-typed-world) two import declarations of one package: both bind members of it
import { count } from 'kit';
import { limit } from 'kit';

export function budget(n: number): number {
  const c = count();
  const l = limit();
  if (typeof c !== 'number' || typeof l !== 'number' || c <= 0 || l <= 0) return -1;
  return c + l - n;
}
