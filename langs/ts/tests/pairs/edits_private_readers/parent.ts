export class Counter {
  constructor(private start: number) {}
  next(n: number): number {
    return this.#step(n) + this.start;
  }
  #step(n: number): number {
    return n + 1;
  }
}
