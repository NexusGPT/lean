// (lane m-loadfail) the declaration form of a top-level await (await using): its disposal rejects on both sides, so the module never loads
export function scaled(n: number): number {
  return n * 2;
}

const disposable = { async [Symbol.asyncDispose]() { throw new Error("stand-in rejected"); } };
await using held = disposable;
