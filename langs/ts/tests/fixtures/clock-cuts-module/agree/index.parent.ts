// a file whose changed top-level statement both sides evaluate alike: the module unit's every input completes on both
// sides, unless the test's injected cut ends one
export const LIMIT = 2 * 3;
export function scaled(n: number): number { return n * LIMIT; }
