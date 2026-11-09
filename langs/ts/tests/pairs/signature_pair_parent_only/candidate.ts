// the parent takes a tag first and trims it; the candidate dropped the tag: what both return is the same
export function pick(xs: number[], k: number): number {
  if (k < 0 || k >= xs.length) return -1;
  return xs[k];
}
