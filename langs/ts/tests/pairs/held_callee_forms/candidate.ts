// A value whose type nothing checked (`x as T` from unknown) reaches a caller through a same-file callee of any form the
// translator reads: the callee is read once more at Any for the call (design/w9cu-language-coverage.md).
export interface Part { on: boolean; s: string }
export interface Flag { on: boolean }

// a callee that calls another same-file unit, its result held
function named(p: Part): boolean { return p.s !== ""; }
function scrub(p: Part): Flag {
  return (named(p) ? { on: p.s } : { on: p.on }) as unknown as Flag;
}
export function callsHeld(p: Part): string {
  const q = scrub(p);
  return `${q.on}`;
}
// `&& true` on a field of what such a callee returns: an operation on Any ("abc" && true is true)
export function callsBumped(p: Part): string {
  return `${scrub(p).on && true}`;
}

// a callee with a default parameter, its result held
function pick(x: unknown, d: boolean = false): boolean {
  return (x ?? d) as boolean;
}
export function defaultHeld(x: unknown): string {
  const v = pick(x);
  return `${v}`;
}
export function defaultBumped(x: unknown): string {
  return `${pick(x) && true}`;
}

// a private method (no subclass may replace it), its result held
export class Box {
  private conv(x: unknown): boolean { return x as boolean; }
  show(x: unknown): string { const v = this.conv(x); return `${v}`; }
  showBumped(x: unknown): string { return `${this.conv(x) && true}`; }
}
