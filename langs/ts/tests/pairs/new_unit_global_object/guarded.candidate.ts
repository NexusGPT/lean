export const wide: boolean = typeof window !== "undefined" && typeof self !== "undefined";
export function clamp(n: number): number {
  if (n < 0) return 0;
  return n > 9 ? 9 : n;
}
