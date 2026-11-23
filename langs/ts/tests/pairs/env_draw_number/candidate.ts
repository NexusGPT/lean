// (lane m-envload, design/env-draw.md) the top level stops when PORT is not a number; the unit reads the number
const PORT = Number(process.env.PORT);
if (!Number.isFinite(PORT)) {
  throw new Error("PORT must be a number");
}
export function scaled(n: number): number {
  return n * PORT * 3;
}
