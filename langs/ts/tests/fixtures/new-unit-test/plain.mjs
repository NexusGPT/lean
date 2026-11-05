// a function unit in a .mjs file (lane w9dn): its proposed test imports './plain.mjs', never './plain'
export function clamp(n, lo, hi) {
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}
