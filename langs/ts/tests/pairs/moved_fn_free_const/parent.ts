// (m-hard-ask, design/import-bind.md) the parent declares scale and the constant it reads in this file
const RATE = 2;
function scale(n: number): number {
  return n * RATE;
}
export const makeScaled = (n: number): number => scale(n);
export const LABEL = 'scaled';
