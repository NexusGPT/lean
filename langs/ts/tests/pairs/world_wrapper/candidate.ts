// (lane w9cs) a module that reads the wrapper's own values, `__dirname` and `__filename`, which CommonJS gives and the
// ESM loader of a new unit did not (`ASK(CommonJS wrapper): __dirname is not defined`): they are the loader's own, the
// file's place, bound at the module's start (world.mjs wrapperPrelude)
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');

// the file's place is lean's own, never asserted: the unit's values are what it computes from its arguments
export function assetPath(name: string): string {
  const safe = name.replace(/[^\w.-]+/g, '_');
  return safe.length === 0 ? '' : path.basename(path.join(ROOT, 'assets', safe));
}

export function sameFolder(other: string): boolean {
  return path.dirname(other) === path.dirname(__filename);
}
