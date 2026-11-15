import { trim, upper } from './util';

export function first(s: string): string {
  return trim(s).split(' ')[0];
}

export function loud(s: string): string {
  return typeof upper === 'function' ? upper(s) : s;
}

export function last(s: string): string {
  const w = trim(s).split(' ');
  return w[w.length - 1];
}
