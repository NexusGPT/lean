import type { Key } from 'heavy-kit';
import { tag } from '@w9ee/core';

export class Store {
  private items = new Map<string, number>();
  async put(k: Key, v: number): Promise<number> { await Promise.resolve(); this.items.set(k.id, v); return this.items.size; }
  async get(k: Key): Promise<number> {
    await Promise.resolve();
    return this.items.get(k.id) ?? 0;
  }
}

export async function label(k: Key): Promise<string> {
  await Promise.resolve();
  const t = tag(k.id);
  return t || 'none';
}
