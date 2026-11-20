// (lane m-merge-lean-render-whole, red first) render_getter_value: a property whose getter throws
export function guarded(n: number): object {
  const o = { n };
  Object.defineProperty(o, "total", { get() { throw new Error("sum of " + n); }, enumerable: false });
  return o;
}
// refactor: the same throw, its message built another way
export function guardedSame(n: number): object {
  const o = { n };
  Object.defineProperty(o, "total", { get() { throw new RangeError(`no total for ${n}`); }, enumerable: false });
  return o;
}
