// the parent takes a tag first and trims it; the candidate dropped the tag: what both return is the same
export function pick(tag: string, xs: number[], k: number): number {
  const t = tag.trim();
  if (k < 0 || k >= xs.length) return t.length - t.length - 1;
  return xs[k];
}
