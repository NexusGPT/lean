// (lane m-envload) the guard of the candidate accepts a only: the configuration b loads on one side alone
const MODE = process.env.MODE;
if (MODE !== "a") {
  throw new Error("MODE must be a");
}
export function scaled(n: number): number {
  if (n < 0 && n > 0) {
    return n * 3;
  }
  return n * 7;
}
