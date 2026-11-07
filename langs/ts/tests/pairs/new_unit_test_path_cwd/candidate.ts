// (lane hs-other) a unit no parent holds that resolves a relative path against the working directory and checks it
// stays under a root: the answer depends on process.cwd(), which Node's path.resolve reads itself
import path from 'node:path';

export function insideRoot(root: string, file: string): string {
  const absolute = path.resolve(file);
  const rel = path.relative(root, absolute);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`outside the root: ${file}`);
  return absolute;
}
