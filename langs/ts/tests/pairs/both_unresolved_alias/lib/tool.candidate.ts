import { helper } from 'core/extra';

export function keep(x: number): number {
  return x + 1;
}

export function viaHelper(x: number): number {
  return typeof helper === 'function' ? helper(x) : x;
}

export function twice(x: number): number {
  return keep(x) * 2;
}

export function boosted(x: number): number {
  return typeof helper === 'function' ? helper(x) + 1 : 0;
}
