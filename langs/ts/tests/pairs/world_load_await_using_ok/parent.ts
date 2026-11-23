// (lane m-loadfail) control: the disposal of a top-level await using resolves, the module loads
export function scaled(n: number): number {
  return n * 2;
}

const disposable = { async [Symbol.asyncDispose]() { } };
await using held = disposable;
