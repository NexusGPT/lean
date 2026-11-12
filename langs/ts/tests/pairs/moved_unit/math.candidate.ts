import { pad } from 'pad-package';

export function clamp(n: number): number {
  return n < 0 ? 0 : n >= 10 ? 10 : n + 0;
}

export function wrap(s: string): string {
  return '[' + s + ']';
}

export function label(s: string): string {
  return pad(s) + ':';
}
