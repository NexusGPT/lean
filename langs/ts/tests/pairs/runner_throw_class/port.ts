// a unit the PR adds with its tests: one test expects a throw of a class the unit never throws on that input
export function parsePort(text: string): number {
  const n = Number(text);
  if (!Number.isInteger(n)) throw new TypeError(`not a port: ${text}`);
  if (n < 0 || n > 65535) throw new RangeError(`out of range: ${n}`);
  return n;
}
