
const STEP = 2;

function bounded<T extends (n: number) => unknown>(f: T): T {
  return f;
}

export function load(n: number): number {
  return n + STEP;
}

export function save(n: number): number {
  return n * STEP;
}
