export class Limits {
  limit = 10;
  constructor(public start: number) {}

  over(n: number): boolean {
    return n > this.limit;
  }
}
