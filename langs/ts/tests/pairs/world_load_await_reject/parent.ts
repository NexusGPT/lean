// (lane m-loadfail) the twin of world_load_throw_own for a top-level await that rejects: both sides' module never loads, no call into lean's world before the rejection
export function scaled(n: number): number {
  return n * 2;
}

await Promise.reject(new Error("stand-in rejected"));
