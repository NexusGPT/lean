import { clamp } from '#internal/clamp';

export function level(n: number): number {
  return clamp(n) * 2;
}

export function levelOff(n: number): number {
  return clamp(n) * 2;
}
