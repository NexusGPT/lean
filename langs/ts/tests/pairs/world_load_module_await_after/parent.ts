// (lane m-loadfail, the lead's ruling of 23 Nov) the candidate adds an export AFTER the rejected top-level await: the change never ran
export function scaled(n: number): number {
  return n * 2;
}

await Promise.reject(new Error("stand-in rejected"));
