// A value whose type nothing checked (`x as T` from unknown) handed to a plain parameter of a same-file callee whose
// other parameter has a default: the callee is read once more with that parameter at Any (design/w9cu-language-coverage.md).

// a held argument to a plain parameter of a callee with a default parameter
function inc(v: number, by: number = 1): number { return v + by; }
export function argHeld(x: unknown): string {
  const a = x as number;
  return `${inc(a)}`;
}
// `+ 0` on the held value before the call: an operation on Any ("a" + 0 is "a0")
export function argBumped(x: unknown): string {
  return `${inc((x as number) + 0)}`;
}
