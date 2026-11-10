export class Counter {
  label: string | null = 'n';
  protected step = 1;
  format = (n: number) => ({ value: n, unit: 'px' as const });

  constructor(public start: number) {}

  next(n: number): number {
    return Math.min(n + this.step, 12);
  }
}

export function make(): Counter {
  return new Counter(0);
}
