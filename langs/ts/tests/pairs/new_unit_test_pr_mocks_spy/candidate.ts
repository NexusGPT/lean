// a unit that reads a store the module holds; the PR's test replaces the store's member with a spy
export interface Store { load(id: string): Promise<string | null>; }
export const store: Store = { async load(id: string) { return id.length ? null : null; } };
export function shout(s: string): string { return s.toUpperCase(); }

export async function title(id: string): Promise<string> {
  const raw = await store.load(id);
  return raw === null ? 'untitled' : raw.toLowerCase();
}
