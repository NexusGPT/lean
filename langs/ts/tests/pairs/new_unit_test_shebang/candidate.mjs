#!/usr/bin/env node
// (lead, lane w9g17) a script with a shebang line: the writer's loader must prepare it as lane B's does (the line stripped)
export function clamp(n, lo, hi) {
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}
