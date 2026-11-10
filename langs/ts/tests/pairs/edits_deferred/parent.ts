export class Counter {
  label: string = 'n';
  private step = 1;
  format = (n: number) => ({ value: n, unit: 'px' as string });

  constructor(public start: number) {}

  next(n: number): number {
    return Math.min(n + this.step, 10);
  }
}

export function make(): Counter {
  return new Counter(0);
}
