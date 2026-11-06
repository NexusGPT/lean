import { scale } from "./helper.mjs";
export function grow(n: number): number {
  if (n > 10) return scale(n);
  return n + 1;
}
