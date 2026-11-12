export class Store {
  items: string[] = [];

  add(item: string): number {
    this.items.push(item.trim().toLowerCase());
    return this.items.length;
  }
}
