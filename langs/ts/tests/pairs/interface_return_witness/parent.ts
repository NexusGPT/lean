export interface Store { delete(id: string): { affected?: number } }

export function remove(store: Store, id: string): void {
  store.delete(id);
}

export function count(items: string[]): number {
  return items.length;
}

export function label(id: string): string {
  return id.toUpperCase();
}
