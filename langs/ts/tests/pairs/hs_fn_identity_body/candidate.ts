
const STEP = 2;

export function load(n: number): number {
  return n + STEP;
}

export function save(n: number): number {
  return n * STEP + 1;
}
