export interface Store { delete(id: string): { affected?: number } }

export function remove(store: Store, id: string): boolean {
  const result = store.delete(id);
  return (result.affected ?? 0) > 0;
}

export function count(items: string[], extra: number): number {
  return items.length + extra;
}

export function label(id: number): number {
  return id + 1;
}
