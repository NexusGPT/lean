export type In = { k: string; m?: string };
export type Box = { inner: In; id: string };

// key_order_param_path: a record the unit builds, handed to a same-file function. The callee's parameter reads the
// record's key order only where it reaches a reader of it (JSON.stringify): a path of fields read for a value that holds
// no record, a write of a field, or a hand to another same-file function whose parameter reads no order observes none
// (translate.mjs paramReadsOrder; design/w9cu-language-coverage.md, 4). Each unit hands a literal in one order here and in
// another in the candidate.
function size(o: Box): number { return o.inner.k.length + o.id.length; }
function setM(o: Box, v: string): void { o.inner.m = v; }
function sizeVia(o: Box): number { return size(o); }
function encInner(o: Box): string { return JSON.stringify(o.inner); }
function encVia(o: Box): string { return encInner(o); }
export function deepRead(x: string, y: string): number { return size({ inner: { k: x, m: y }, id: y }); }
export function written(x: string, y: string): number { const b = { inner: { k: x }, id: y }; setM(b, y); return b.id.length; }
export function handedOn(x: string, y: string): number { return sizeVia({ inner: { k: x, m: y }, id: y }); }
export function viaInner(x: string, y: string): string { return encInner({ inner: { k: x, m: y }, id: y }); }
export function viaInnerOn(x: string, y: string): string { return encVia({ inner: { k: x, m: y }, id: y }); }
