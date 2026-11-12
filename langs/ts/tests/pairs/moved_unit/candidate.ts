import { clamp, wrap, label } from './math';

export function score(xs: number[]): string {
  return wrap(String(xs.reduce((a, x) => a + clamp(x), 0)));
}

export function tag(s: string): string {
  return label(s);
}
