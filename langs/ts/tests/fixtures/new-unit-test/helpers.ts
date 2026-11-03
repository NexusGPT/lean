// (lane w9be) helpers no export names, tested through the exported functions that call them
// a private normaliser of two statements, reached by both calls of an exported key
function normalise(s: string): string {
  const trimmed = s.trim();
  return trimmed.toLowerCase();
}
export function key(a: string, b: string): string { return normalise(a) + ':' + normalise(b); }

// a helper reached through a private middle function: the exported caller is two calls away
function quote(s: string): string { return `"${s}"`; }
function field(name: string, value: number): string { return `${quote(name)}=${value}`; }
export function line(name: string, value: number): string { return `${field(name, value)};`; }

// a helper its exported caller calls only on an input the declared type does not admit (a defensive guard): no admitted
// draw reaches it, and the reason names the caller tried and the statement
function special(s: unknown): string { return `<${String(s)}>`; }
export function label(s: string): string {
  if (typeof s !== 'string') return special(s);
  return s;
}

// a helper only a class member calls: the member limit stands, and the reason names the member
function pad(n: number): string { return String(n).padStart(4, '0'); }
export class Ticket {
  constructor(readonly n: number) {}
  code(): string { return pad(this.n); }
}

// a helper nothing calls
function orphan(x: number): number { return x * 3; }

// a helper only the module's own top level calls (a script's body): the reason says so
function banner(s: string): string { return `== ${s} ==`; }
if (typeof globalThis.process === 'undefined') banner('');
