export function label(x: number, flags: { on: boolean }): string {
  const tag = 'v';
  const base = x * 3;
  const pad = tag.length;
  return tag + base + pad + (flags.on ? 1 : 0);
}
