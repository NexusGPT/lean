export function portLabel(n: number, s: string): string {
  if (n < 1000 || n > 1010) throw new Error('port out of range');
  if (s.length !== 12) throw new Error('label must be 12 long');
  return s + ":" + n;
}
