export class Limits {
  limit = 20;
  constructor(public start: number) {}

  over(n: number): boolean {
    return n > this.limit;
  }
}
