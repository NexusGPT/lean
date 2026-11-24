export class Store {
  private held = new Set<string>();
  add(k: string): void { this.held.add(k); }
  use(k: string): number {
    if (!this.held.has(k)) throw new Error('unknown key');
    return k.length + 1;
  }
}
