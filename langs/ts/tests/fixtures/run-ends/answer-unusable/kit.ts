export class Store {
  find(name: string): { id: number } | null { return name.length < 0 ? { id: 1 } : null; }
}
