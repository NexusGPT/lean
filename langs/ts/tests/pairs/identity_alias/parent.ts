// One object at two places of the input is one identity (ECMA-262 6.1.7: an object is a reference): a write through
// one place shows through the other, and an identity test of the two places is true; two objects with equal contents
// are two identities, and the test is false. The candidates test or read contents instead.
export type Leaf = { v: number };
// writes the first leaf, then reads the second: 1 when they are one object
export function readAfterWrite(a: Leaf, b: Leaf): number { a.v = 1; return b.v; }
// writes through the array, then reads the leaf: true when the leaf is the array's first element
export function readAfterPush(xs: Leaf[], b: Leaf): boolean { if (xs.length > 0) xs[0].v = 7; return b.v > 5; }
// the identity of the two arguments
export function sameLeaf(a: Leaf, b: Leaf): boolean { return a === b; }
// the leaf itself among the array's elements
export function holds(xs: Leaf[], b: Leaf): boolean { return xs.includes(b); }
// the place of the leaf itself
export function placeOf(xs: Leaf[], b: Leaf): number { return xs.indexOf(b); }
