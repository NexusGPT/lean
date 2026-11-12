export function total(xs: number[]): number {
  return xs.reduce((a, x) => a + Math.max(0, x), 0);
}

export function keep(n: number): number {
  return n + 1;
}
