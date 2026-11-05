// the unit's file imports `randomUUID` too, so the binding is read twice at link (both the linker's), and links ids.ts.
// labelFor reads a module binding set at load and asks the world nothing: a test with no stub
import { randomUUID } from 'node:crypto';
import { freshId } from './ids';

let fallback = 'label';

export function labelFor(name: string): string {
  const base = name.trim();
  return base.length > 0 ? base : fallback;
}

export function labelId(name: string): string {
  return freshId(labelFor(name)) + randomUUID().slice(0, 0);
}
