// (lane m-envload) four tied literals, the change shows under none
const MODE = process.env.MODE;
if (!["a", "b", "c", "d"].includes(MODE as string)) {
  throw new Error("MODE is not one of the listed");
}
export function scaled(n: number): number {
  if (n < 0 && n > 0) {
    return n * 3;
  }
  return n * 7;
}
