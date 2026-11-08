import { LIMIT } from './candidate';
export function clamp(n: number): number {
  return n > LIMIT ? LIMIT : n;
}
