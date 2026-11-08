// (lane w9g11, design/w9g11-side-copies.md) a module whose helper imports it back: the parent side, read as a copy standing
// for this file (expect.json parentAs), must see its own LIMIT through the cycle, not this file's
import { clamp } from './helper';
export const LIMIT = 3;
export function count(xs: number[]): number {
  return clamp(xs.length);
}
