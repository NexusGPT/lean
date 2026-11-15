export class Limits {
  limit = 10;

  over(n: number): boolean {
    return n > this.limit;
  }
}
