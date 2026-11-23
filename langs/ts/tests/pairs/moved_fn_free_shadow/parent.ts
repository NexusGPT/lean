// (m-hard-ask, design/import-bind.md) the parent declares scale and the constant it reads in this file; scale also
// declares its own RATE in one branch
const RATE = 2;
function scale(n: number, big: boolean): number {
  if (big) {
    const RATE = 10;
    return n * RATE;
  }
  return n * RATE;
}
export const makeScaled = (n: number): number => scale(n, n > 100);
export const LABEL = 'scaled';
