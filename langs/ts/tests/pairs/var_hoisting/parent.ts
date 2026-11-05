// `var` read with JavaScript's own scope (lane w9cn2, design/w9cn2-var-hoisting.md): one binding per function, hoisted,
// undefined until a declaration assigns it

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

// a read before the declaration inside a loop: undefined on the first turn, the last turn's value after
export function readBeforeLoop(xs: number[]): number {
  let sum = 0;
  for (const x of xs) {
    sum = sum + (prev ?? 0);
    var prev: number | undefined = x;
  }
  return sum;
}

// a var in a loop body with no start value: one binding for every turn, so a turn that does not assign it reads the
// last turn's value
export function carried(xs: number[]): number {
  let out = 0;
  for (const x of xs) {
    var last: number | undefined;
    if (x > 0) last = x;
    out = out + (last === undefined ? 0 : last);
  }
  return out;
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

// closures over a loop's var: one binding, so every closure reads its last value
export function loopClosure(n: number): number {
  const fs: Array<() => number> = [];
  for (var i = 0; i < 3; i++) fs.push(() => i * n);
  return fs[0]() + fs[1]();
}

// the same parent; its candidate gives what a binding per turn would (the closures read 0 and 1)
export function loopClosureLet(n: number): number {
  const fs: Array<() => number> = [];
  for (var i = 0; i < 3; i++) fs.push(() => i * n);
  return fs[0]() + fs[1]();
}

// a for header's var counter read only inside the loop (the escape fixture for_desugar_var before lane w9cn2)
export function forCounter(xs: number[]): number {
  let acc = 0;
  for (var i = 0; i < xs.length; i += 2) acc = acc + xs[i];
  return acc;
}
