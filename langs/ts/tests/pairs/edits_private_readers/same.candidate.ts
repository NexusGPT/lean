export class Label {
  text(n: number): string {
    return this.#format(n);
  }
  #format(n: number): string {
    return String(n) as string;
  }
}
