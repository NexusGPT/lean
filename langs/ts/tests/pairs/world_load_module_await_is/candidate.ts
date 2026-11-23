// (lane m-loadfail, the lead's ruling of 23 Nov) the changed statement IS the rejected await, the same error on both sides: reached
export function scaled(n: number): number {
  return n * 3;
}

await Promise.reject(new Error("stand-in " + "rejected"));
