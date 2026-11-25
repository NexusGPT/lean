export function limit(n: number): void {
  if (n > 7) throw new Error('above limit');
}
