export class Pricer {
  total(items: number[]): number {
    return this.#sum(items);
  }
  #sum(items: number[]): number {
    let s = 0;
    for (const x of items) s += this.#round(x);
    return s;
  }
  #round(x: number): number {
    return Math.round(x);
  }
}
