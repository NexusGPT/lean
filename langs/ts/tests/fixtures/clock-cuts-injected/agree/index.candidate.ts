// a unit both sides agree on: every drawn input completes on both, unless the test's injected cut ends one
export function scaled(n: number, k: number): number {
  if (k > 3) return n + n;
  return n + n + k - k;
}
