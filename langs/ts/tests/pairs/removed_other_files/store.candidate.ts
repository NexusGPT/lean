export class Store {
  items: string[] = [];

  add(item: string): number {
    this.items.push(item);
    return this.items.length;
  }
}
