// (lane hs-compared-members) a member of an `unknown` parameter tested by `typeof`: no draw holds the member, so
// `return e.size * 2` runs only on an input whose `size` is a number
export function sizeOf(entry: unknown): number {
  if (!entry || typeof entry !== 'object') {
    return -1;
  }
  const e = entry as { size?: unknown };
  if (typeof e.size === 'number') {
    return e.size * 2;
  }
  return 0;
}
