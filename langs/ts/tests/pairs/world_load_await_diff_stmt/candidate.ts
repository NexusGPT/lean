// (lane m-loadfail) both sides' top-level await rejects the same; the candidate also exports a constant before it: the module never loads, so no export is observed
export function scaled(n: number): number {
  return n * 3;
}

export const pad = 1;

await Promise.reject(new Error("stand-in rejected"));
