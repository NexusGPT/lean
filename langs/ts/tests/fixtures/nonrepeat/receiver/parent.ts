class Store {
  constructor(private offset: number) {}
  get(value: number): number { return value + this.offset + 0; }
}
export class Caller {
  read(value: number): number {
    const store = new Store(2);
    return store.get(value);
  }
}
