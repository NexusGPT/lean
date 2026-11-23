// (lane m-envload, design/env-draw.md) the top level stops when SECRET_KEY is absent; the unit reads the value the load made
const KEY = process.env.SECRET_KEY;
if (!KEY) {
  throw new Error("SECRET_KEY is required");
}
export function scaled(n: number): number {
  return n * KEY.length * 2;
}
