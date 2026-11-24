// (lane m-loadfail) the candidate alone rejects at load: the answer is as before
export function scaled(n: number): number {
  return n * 3;
}

await Promise.reject(new Error("stand-in rejected"));
