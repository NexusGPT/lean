export class Box {
  private value: number = 0;
  replace(next: number): void { this.value = next; }
  read(): number { return this.value; }
}
