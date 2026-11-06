// (lane w9ep) a parameter of the language's own function type: every value of it is callable
export function runOnce(cb: Function, n: number): number {
  cb(n);
  return n + 2;
}
