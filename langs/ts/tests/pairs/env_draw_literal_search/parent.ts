// (lane m-envload, design/env-draw.md) the wrong-decision stand-in: the change shows only when MODE is alpha; the guard lists omega first
const MODE = process.env.MODE;
if (MODE !== "omega" && MODE !== "alpha") {
  throw new Error("MODE must be omega or alpha");
}
export function scaled(n: number): number {
  return MODE === "alpha" ? n * 2 : n * 7;
}
