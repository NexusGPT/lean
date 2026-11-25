export class Box {
  private values = new Map<string, string>();
  store(key: string) { this.values.set(key, key); }
  read(key: string) { return this.values.get(key); }
}
