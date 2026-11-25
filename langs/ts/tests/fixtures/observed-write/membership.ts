const entries = new Map<string, string>();
export function remember(key: string, value: string): void { entries.set(key, value); }
export function remove(key: string): void { entries.delete(key); }
export function read(key: string): boolean { return entries.has(key); }
