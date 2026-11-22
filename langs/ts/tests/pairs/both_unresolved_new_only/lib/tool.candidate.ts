import { helper } from 'core/extra';

export function keep(x: number): number {
  return x + 1;
}

export function twice(x: number): number {
  return typeof helper === 'function' ? helper(keep(x)) : keep(x) * 2;
}
