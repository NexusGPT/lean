// the moved function, the same text; the module it moved to binds RATE to another value
const RATE = 3;
export function scale(n: number, big: boolean): number {
  if (big) {
    const RATE = 10;
    return n * RATE;
  }
  return n * RATE;
}
