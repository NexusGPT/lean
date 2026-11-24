// (lane m-envload, design/env-draw.md) the top level stops unless MODE is one of two literals; the unit reads it
const MODE = process.env.MODE;
if (MODE !== "alpha" && MODE !== "omega") {
  throw new Error("MODE must be alpha or omega");
}
export function scaled(n: number): number {
  return MODE === "alpha" ? n * 2 : n * 7;
}
