// the breaks of `var` read with JavaScript's own scope (lane w9cn2, design/w9cn2-var-hoisting.md): rule 1, a hoisted binding
// starts undefined (LEAN_BREAK=var-hoist); rule 2, a loop's var is one binding (LEAN_BREAK=var-one-binding)

// a read after the block that declares it: the binding is the function's, undefined when the block did not run
export function afterBlock(n: number): number {
  if (n > 0) {
    var label: number | undefined = n * 2;
  }
  return label === undefined ? -1 : label;
}

// a read before the declaration: the binding exists from the top of the function and holds undefined there
export function readBefore(n: number): number {
  const first = start ?? -1;
  var start: number | undefined = n;
  return first + start;
}

// the same parent; its candidate gives what a binding per turn would (last starts undefined each turn)
export function carriedLet(xs: number[]): number {
  let out = 0;
  for (const x of xs) {
    var last: number | undefined;
    if (x > 0) last = x;
    out = out + (last === undefined ? 0 : last);
  }
  return out;
}
