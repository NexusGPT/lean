export function tally(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}
