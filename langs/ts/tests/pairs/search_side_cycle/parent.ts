// (lane w9g11, design/w9g11-side-copies.md) the parent side of search_side_cycle: a copy standing for candidate.ts whose
// LIMIT is 2; the helper's `./candidate` must resolve to this file on this side
import { clamp } from './helper';
export const LIMIT = 2;
export function count(xs: number[]): number {
  return clamp(xs.length);
}
