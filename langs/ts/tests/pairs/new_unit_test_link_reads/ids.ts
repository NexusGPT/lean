// a second importer of the same builtin binding: the loader's synthetic module reads `randomUUID` once more at link
import { randomUUID } from 'node:crypto';

export function freshId(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}
