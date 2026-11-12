import path from 'node:path';

// the folder the module's data sits in, as the module finds it at load
const dir = path.join(import.meta.dirname, 'data');
const { filename } = import.meta;

export function depth(): number {
  return dir.endsWith(path.sep) ? 0 : dir.split(path.sep).length;
}

export function own(): boolean {
  return filename.length > 0;
}
