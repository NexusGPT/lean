// (lane m-loadfail, the lead's ruling of 23 Nov) the candidate adds an export BEFORE the rejected top-level await: the change ran
export function scaled(n: number): number {
  return n * 3;
}

export const pad = 1;
await Promise.reject(new Error("stand-in rejected"));
