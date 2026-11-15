import { scale } from 'host-fork';
export function price(n: number): number {
  if (n < 0) return 0;
  return n > 100 ? 100 : n;
}
export const factor = (): number => scale;
