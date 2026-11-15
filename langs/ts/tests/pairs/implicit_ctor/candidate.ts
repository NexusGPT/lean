export class Limits {
  limit = 20;

  over(n: number): boolean {
    return n > this.limit;
  }
}
