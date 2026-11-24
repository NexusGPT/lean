// (lane m-envload) the guard accepts a or b
const MODE = process.env.MODE;
if (MODE !== "a" && MODE !== "b") {
  throw new Error("MODE must be a or b");
}
export function scaled(n: number): number {
  if (n < 0 && n > 0) {
    return n * 2;
  }
  return n * 7;
}
