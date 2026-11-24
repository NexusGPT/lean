// (lane m-envload, design/env-draw.md) the guard asks for a form no candidate of lean satisfies (three digits, a dash, three digits)
const CODE = process.env.ACCESS_CODE;
if (!CODE || !/^\d{3}-\d{3}$/.test(CODE)) {
  throw new Error("ACCESS_CODE has the wrong form");
}
export function scaled(n: number): number {
  return n * CODE.length * 2;
}
