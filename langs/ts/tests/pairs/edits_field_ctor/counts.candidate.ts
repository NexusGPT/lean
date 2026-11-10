export class Counts {
  count: number | undefined = 0;
  constructor(public name: string) {}

  size(): number {
    return (this.count ?? 0) + 2;
  }
}
