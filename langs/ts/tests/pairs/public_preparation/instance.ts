export class Box {
  private value?: string;
  store(value: string) { this.value = value; }
  read() { return this.value ?? ""; }
}
