import { Loc, locOf } from './lib';
export type Pt = { a: string; b: string };

// key_order_callee_result: a record a same-file function returns, handed to the outside (JSON.stringify writes the keys
// in property order). Its order is the order the callee's body builds it, read in the callee, each parameter standing
// for the caller's argument (translate.mjs calleeKeyOrder; design/w9cu-language-coverage.md, 7).
function mk(x: string, y: string): Pt { return { b: y, a: x }; }
function mkLocal(x: string, y: string): Pt { return { a: x, b: y }; }
function pass(p: Pt): Pt { return p; }
function maybe(x: string, y: string, on: boolean): Pt | undefined { if (!on) return undefined; return { a: x, b: y }; }
function enc(o: Pt): string { return JSON.stringify(o); }
function loc(id: string): Loc { return locOf(`agents/${id}`); }
// the callee's literal reordered in the candidate: the outside writes another text
export function built(x: string, y: string): string { return JSON.stringify(mk(x, y)); }
// mk's result handed to a same-file helper that hands its parameter to the outside (the order handed at the helper's
// call, translate.mjs unitArgOrdered): mk's literal reordered in the candidate
export function viaHelper(x: string, y: string): string { return enc(mk(x, y)); }
// the callee's result through a const local in the candidate: one order
export function builtLocal(x: string, y: string): string { const r = mkLocal(x, y); return JSON.stringify(r); }
// the caller's literal through the callee's parameter, reordered in the candidate
export function throughParam(x: string, y: string): string { return JSON.stringify(pass({ b: y, a: x })); }
// a callee returning a record or nothing (through a const local in the candidate)
export function maybeBuilt(x: string, y: string, on: boolean): string { const v = maybe(x, y, on); return JSON.stringify(v); }
// an outside builder's answer returned by the callee: its own object (through a const local in the candidate)
export function located(id: string): string { const l = loc(id); return JSON.stringify(l); }
