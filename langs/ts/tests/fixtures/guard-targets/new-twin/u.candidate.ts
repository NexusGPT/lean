export function zeroOnly(n: number): string {
  if (n !== 0) throw new Error('not zero');
  return 'zero';
}
