export function label(x: number, mode: string): string {
  const tag = 'v';
  const base = x * 2;
  const pad = tag.length;
  return tag + base + pad + mode.length;
}
