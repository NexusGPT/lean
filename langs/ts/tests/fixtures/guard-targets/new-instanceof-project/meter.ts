export class Meter {
  private total = 0;
  constructor(private unit: string) {}
  add(n: number): this { this.total += n; return this; }
  read(): string { return this.total + " " + this.unit; }
}
