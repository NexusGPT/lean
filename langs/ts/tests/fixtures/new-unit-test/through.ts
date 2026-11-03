// (lane w9bh, design/w9bh-merge.md) helpers no export names whose calls hand out a function, or call a callback beside a
// request of the world: each is tested through its exported caller, and the case is the one a direct unit would have
// (lane w9as: drives, callbacks and the world's stubs in one case; lane w9be: through the caller)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// a helper that hands out functions: the test calls the caller, binds what it returned and drives it as lean did
function counterFrom(start: number) {
  let n = start;
  return {
    next(): number { n += 1; return n; },
    reset(): void { n = start; },
  };
}
export function makeCounter(start: number) {
  return counterFrom(start);
}

// a helper that hands out a function whose every call reads a file: the drives' reads are stubs, in lean's order
function readerAt(dir: string): (name: string) => string {
  return (name: string) => readFileSync(join(dir, name), 'utf8');
}
export function openDir(dir: string): (name: string) => string {
  return readerAt(dir);
}

// a helper that calls the callback its caller hands on, beside a read of the clock: the spy answers the callback, the
// fake timers the clock
function stampEach(items: string[], f: (s: string) => string): string[] {
  const at = Date.now();
  return items.map((s) => `${f(s)}@${at}`);
}
export function tagItems(items: string[], f: (s: string) => string): string[] {
  return stampEach(items, f);
}
