// an integer past 2^53 (ECMA-262 6.1.6.1): every sum is rounded to binary64, so (a + b) - b is not a once a + b passes
// 2^53 (a = 1, b = 2^53), and only a sum the program bounds below 2^53 is the exact one (design/number-model.md)
function bump(v: number, by: number = 1): number { return v + by; }
export function cancel(a: number, b: number): number { return arguments[0] + b - b; }
export function swapped(a: number, b: number): number { return arguments[0] + b; }
export function heldSum(x: unknown): string { const r = bump(x as number); return `${r}`; }
export function lengthBack(xs: string[]): number { return xs.length + 1 - 1; }
