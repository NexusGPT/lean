import { pad } from './util';

export function clamp(n: number): number {
  return n < 0 ? 0 : n > 10 ? 10 : n;
}

export function wrap(s: string): string {
  return '[' + s + ']';
}

export function score(xs: number[]): string {
  return wrap(String(xs.reduce((a, x) => a + clamp(x), 0)));
}

export function label(s: string): string {
  return pad(s) + ':';
}
