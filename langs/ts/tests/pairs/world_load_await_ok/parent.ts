// (lane m-loadfail) control: the top-level await resolves on both sides
export function scaled(n: number): number {
  return n * 2;
}

await Promise.resolve(1);
