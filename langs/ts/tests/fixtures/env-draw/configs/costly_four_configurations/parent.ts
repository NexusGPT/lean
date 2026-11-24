// (lane m-envload) four tied literals; a costly unit (a loop a call)
const MODE = process.env.MODE;
if (!["a", "b", "c", "d"].includes(MODE as string)) {
  throw new Error("MODE is not one of the listed");
}
export function scaled(n: number): number {
  let s = 0;
  for (let i = 0; i < 150; i++) {
    s += i % 7;
  }
  if (n < 0 && n > 0) {
    return n * 2;
  }
  return n * 7 + (s > 0 ? 0 : 1);
}
