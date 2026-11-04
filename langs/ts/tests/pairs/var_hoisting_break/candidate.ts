// afterBlock and readBefore: the parent's results with each hoisted binding written by hand; carriedLet: what a binding per
// turn gives (last undefined at each turn's start), a WITNESS

export function afterBlock(n: number): number {
  let label: number | undefined = undefined;
  if (n > 0) {
    label = n * 2;
  }
  return label === undefined ? -1 : label;
}

export function readBefore(n: number): number {
  let start: number | undefined = undefined;
  const first = start ?? -1;
  start = n;
  return first + start;
}

export function carriedLet(xs: number[]): number {
  let out = 0;
  for (const x of xs) {
    let last: number | undefined;
    if (x > 0) last = x;
    out = out + (last === undefined ? 0 : last);
  }
  return out;
}
