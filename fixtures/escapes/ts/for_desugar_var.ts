// expect: var
// a `var` counter in a for header named like a parameter of a function whose parameters hold a default: the body's var
// is a second binding that starts as the parameter's value (ECMA-262 10.2.11 step 28), so `seen` reads the parameter,
// never the counter (node: total([1, 2, 3], 10) is 14; one binding would give 8). lean does not state that reading.
// A `var` counter in a function with plain parameters is read with its function scope (pair var_hoisting, forCounter).
export function total(xs: number[], i = 0, seen = (): number => i): number {
  let acc = 0;
  for (var i = 0; i < xs.length; i += 2) acc = acc + xs[i];
  return acc + seen();
}
