export function add(a: number, b: number): number {
  if (a < 0) return b - a;
  return a + b;
}
