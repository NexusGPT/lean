import { clamp } from '#internal/clamp';

export function level(n: number): number {
  return Math.min(Math.max(n, 0), 10) * 2;
}

export function levelOff(n: number): number {
  return Math.min(Math.max(n, 0), 9) * 2;
}
