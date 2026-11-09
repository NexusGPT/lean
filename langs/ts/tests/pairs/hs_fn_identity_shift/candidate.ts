
const STEP = 2;

const double = (n: number): number => n * STEP;

export function load(n: number): number {
  return n + STEP;
}

export function save(n: number): number {
  return double(n);
}
