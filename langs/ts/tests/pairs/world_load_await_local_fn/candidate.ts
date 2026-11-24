// (lane m-loadfail) both sides' top-level await rejects through an async function of the module itself: no call into lean's world, the module never loads
export function scaled(n: number): number {
  return n * 3;
}

async function boom(): Promise<void> {
  throw new Error("stand-in rejected");
}

await boom();
