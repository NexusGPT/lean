// One object at two places of the input is one identity (ECMA-262 6.1.7: an object is a reference): a write through
// one place shows through the other, and an identity test of the two places is true; two objects with equal contents
// are two identities, and the test is false. The candidates test or read contents instead.
export type Leaf = { v: number };
// reads the second leaf, then writes the first: the old value when they are one object
export function readAfterWrite(a: Leaf, b: Leaf): number { const r = b.v; a.v = 1; return r; }
// reads the leaf, then writes through the array
export function readAfterPush(xs: Leaf[], b: Leaf): boolean { const r = b.v > 5; if (xs.length > 0) xs[0].v = 7; return r; }
// equal contents
export function sameLeaf(a: Leaf, b: Leaf): boolean { return a.v === b.v; }
// an element with equal contents
export function holds(xs: Leaf[], b: Leaf): boolean { return xs.some((x) => x.v === b.v); }
// the place of an element with equal contents
export function placeOf(xs: Leaf[], b: Leaf): number { return xs.findIndex((x) => x.v === b.v); }
