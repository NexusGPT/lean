export class Counts {
  count: number = 0;
  constructor(public name: string) {}

  size(): number {
    return this.count + 1;
  }
}
