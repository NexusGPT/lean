// (lane m-envload) the guard accepts a only; the value z is compared with below the guard, so it is tied, and refused by the guard on both sides
const MODE = process.env.MODE;
if (MODE !== "a") {
  throw new Error("MODE must be a");
}
export function scaled(n: number): number {
  return MODE === "z" ? n * 3 : n * 7;
}
