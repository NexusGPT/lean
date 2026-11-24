// (lane m-loadfail) each side rejects for another reason: the answer is as before
export function scaled(n: number): number {
  return n * 2;
}

await Promise.reject(new Error("stand-in rejected"));
