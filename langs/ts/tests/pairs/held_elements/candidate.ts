// A value whose type nothing checked (`p.s as unknown as boolean`: a string at run time) enters an array: pushed into a
// local, an element or a spread source of a literal, a library callback's result (`map`), directly or through a
// same-file callee. The array is held in turn, its elements Any (design/w9cu-language-coverage.md, 3).
export interface Part { on: boolean; s: string }
function flag(p: Part): boolean { return p.s as unknown as boolean; }

export function pushHeld(p: Part): string {
  const out: boolean[] = [];
  out.push(p.s as unknown as boolean);
  const v = out[0];
  return `${v}`;
}
export function pushBumped(p: Part): string {
  const out: boolean[] = [];
  out.push(p.s as unknown as boolean);
  return `${out[0] && true}`;
}
export function literalHeld(p: Part): string {
  const xs = [p.s as unknown as boolean, p.on];
  const v = xs[0];
  return `${v}`;
}
export function literalBumped(p: Part): string {
  const xs = [p.s as unknown as boolean, p.on];
  return `${xs[0] && true}`;
}
export function mapHeld(ps: Part[]): string {
  const xs = ps.map((p) => flag(p));
  const n = xs.length;
  return `${n}:${xs[0]}`;
}
export function mapBumped(ps: Part[]): string {
  const xs = ps.map((p) => flag(p));
  return `${xs.length}:${xs[0] && true}`;
}
export function spreadHeld(ps: Part[]): string {
  const xs = ps.map((p) => p.s as unknown as boolean);
  const ys = [...xs, true];
  const v = ys[0];
  return `${v}`;
}
export function spreadBumped(ps: Part[]): string {
  const xs = ps.map((p) => p.s as unknown as boolean);
  const ys = [...xs, true];
  return `${ys[0] && true}`;
}
