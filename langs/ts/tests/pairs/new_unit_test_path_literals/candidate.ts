// (lane hs-path-literals) a path the unit tests for absoluteness, for lying under a root (through a function of its file)
// and walks up to the root: a drawn word is a relative path of one segment, so only the root, an absolute segment and
// their relations reach the walk (the cline#13652 resolveContainedProjectedPath shape: `dirname(p) === p` at the root)
import { dirname, isAbsolute, relative } from 'node:path';

function within(root: string, p: string): boolean {
  const r = relative(root, p);
  return r === '' || (!r.startsWith('..') && !isAbsolute(r));
}

export function climb(root: string, target: string): string {
  if (!isAbsolute(target)) return 'relative';
  if (!within(root, target)) return 'outside';
  let at = target;
  let depth = 0;
  while (true) {
    const up = dirname(at);
    if (up === at) return `root after ${depth}`;
    at = up;
    depth++;
  }
}
