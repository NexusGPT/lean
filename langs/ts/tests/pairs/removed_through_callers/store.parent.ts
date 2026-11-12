export class Store {
  items: string[] = [];

  private label(item: string): string {
    return item.trim();
  }

  add(item: string): number {
    this.items.push(this.label(item));
    return this.items.length;
  }

  legacy(): number {
    return this.items.length;
  }
}
