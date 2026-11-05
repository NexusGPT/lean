// A copy is a new object (ECMA-262 13.2.4.1 array spread, 13.2.5.1 object spread, 23.1.3.1 concat, 23.1.3.28 slice,
// 23.1.2.1 Array.from): every identity test against its source is false. The candidate drops the copy, so every test
// reads true there. The identity slots of the value reading: === and !== (7.2.15), Object.is (7.2.10), an array's
// includes (SameValueZero) and indexOf (IsStrictlyEqual) over object elements.
export type Item = { id: number; tag: string };
export async function sameAfterSpread(a: number[]): Promise<boolean> { const b = [...a]; return b === a; }
export function sameAfterSlice(a: number[]): boolean { const b = a.slice(); return b === a; }
export function otherAfterFrom(a: number[]): boolean { const b = Array.from(a); return b !== a; }
export function isAfterConcat(a: number[]): boolean { return Object.is(a.concat(), a); }
export function findsCopy(a: number[]): boolean { const b = [...a]; return [b].includes(a); }
export function placeOfCopy(x: Item): number { const y = { ...x }; return [y].indexOf(x); }
export function assignedCopy(x: Item): boolean { const y = Object.assign({}, x); return y === x; }
export function sortedInPlace(a: number[]): boolean { const b = a.sort((p, q) => p - q); return b === a; }
export function twoCopies(a: number[]): boolean { const b = [...a]; const c = a.slice(); return b === c; }
