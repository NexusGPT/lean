// (lane w9av) parameters whose declared types admit none of lean's plain draws
// a type from a package with no declarations in reach: the program cannot resolve `Span`, so its checker types the
// parameter with its error type; lean draws a handle for it, which the unit passes along without reading
import type { Span } from '@lean-fixture/absent-tracing';

export function spanLabel(span: Span, name: string): string {
  return name.length > 3 ? `${name.slice(0, 3)}…` : name;
}

// a leaf past lean's depth bound (spec.mjs, six levels of records): a string, drawn as a string and admitted as one
export interface Deep { a: { b: { c: { d: { e: { name: string } } } } } }
export function deepName(x: Deep): string {
  return x.a.b.c.d.e.name.length > 2 ? 'long' : 'short';
}

// an object type lean reads no member of: an empty interface, and a record past the depth bound; the unit never reads them
export interface Marker {}
export interface Holder { id: string }
export interface Nest { a: { b: { c: { d: { e: { held: Holder } } } } } }
export function tagged(marker: Marker, nest: Nest, tag: string): string {
  return tag === '' ? 'untagged' : `#${tag}`;
}

// a unit that throws without reading its unresolved argument: the handle is a stand-in, so no fault is claimed on it (a
// test of the argument's type or truth runs no trap, and a value of `Span` may answer otherwise)
export function spanRequired(span: Span): string {
  throw new Error('no span');
}
