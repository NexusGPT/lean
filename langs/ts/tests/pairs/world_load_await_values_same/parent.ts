// (lane m-loadfail) both sides reject their top-level await with the same non-Error value: the load failure on both sides
export function scaled(n: number): number {
  return n * 2;
}

await Promise.reject({ code: 7, text: "stand-in value" });
