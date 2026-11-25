const entries = new Map<string, number>();
export function lookup(key: string) { return entries.get(key); }
export function prime(key: string) { entries.set(key, key); }
