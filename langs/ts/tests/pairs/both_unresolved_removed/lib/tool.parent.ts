import { helper } from 'core/extra';

export function keep(x: number): number {
  return x + 1;
}

export function viaHelper(x: number): number {
  return typeof helper === 'function' ? helper(x) : x;
}
