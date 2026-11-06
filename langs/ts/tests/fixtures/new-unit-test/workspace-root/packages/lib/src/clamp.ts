// (lane w9dx) a unit in a workspace package that declares no runner of its own: the root's jest runs its tests
export function clamp(n: number, lo: number, hi: number): number {
  if (lo > hi) throw new Error('empty range: ' + lo + ' > ' + hi);
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}
