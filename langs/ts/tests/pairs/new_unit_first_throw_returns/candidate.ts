// (lane m-hard-ask-first-throw) new_unit_first_throw_returns
export function half(n: number): number {
  if (n > 0) return n / 2;
  throw new Error('not positive');
}
