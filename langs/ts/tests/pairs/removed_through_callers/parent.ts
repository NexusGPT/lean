function clamp(n: number): number {
  return n < 0 ? 0 : n;
}

export function total(xs: number[]): number {
  return xs.reduce((a, x) => a + clamp(x), 0);
}

function unused(n: number): number {
  return n * 2;
}

export function keep(n: number): number {
  return n + 1;
}
