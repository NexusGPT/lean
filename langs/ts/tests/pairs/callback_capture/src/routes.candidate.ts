import { route, each } from 'router-lib';

export const double = route('/double', (n: number): number => {
  if (n < 0) return 0;
  return n * 2;
});

export const handlers = [1, 2].map((k) => each(k, (n: number): number => n + k));

export function plain(n: number): number {
  return n + 1;
}
