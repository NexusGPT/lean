import path from 'node:path';

// the folder the module's data sits in, found at load
const base = path.dirname(import.meta.filename);

export function dataDir(): string {
  return path.join(base, 'data');
}
