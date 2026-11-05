// the parent's results written with let and const, each hoisted binding by hand, in the parent's order of operations;
// carriedLet and loopClosureLet give what a binding per turn would (each a WITNESS)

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

export function readBeforeLoop(xs: number[]): number {
  let prev: number | undefined = undefined;
  let sum = 0;
  for (const x of xs) {
    sum = sum + (prev ?? 0);
    prev = x;
  }
  return sum;
}

export function carried(xs: number[]): number {
  let last: number | undefined = undefined;
  let out = 0;
  for (const x of xs) {
    if (x > 0) last = x;
    out = out + (last === undefined ? 0 : last);
  }
  return out;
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

export function loopClosure(n: number): number {
  return 3 * n + 3 * n;
}

export function loopClosureLet(n: number): number {
  return 0 * n + 1 * n;
}

export function forCounter(xs: number[]): number {
  let acc = 0;
  for (let i = 0; i < xs.length; i += 2) acc = acc + xs[i];
  return acc;
}
