const entries = new Map<string, number>();
export function lookup(key: string) { return entries.get(key); }
