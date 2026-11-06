// a unit that walks the list a package the checkout lacks (files-sdk: declared, not installed) answers, asking the
// package of each element: lean answers the call with one of its handles, whose elements the iterator yields
import { listFiles, isLarge } from 'files-sdk';

export function countLarge(dir: string): number {
  if (dir.length === 0) throw new Error('no folder');
  let n = 0;
  for (const f of listFiles(dir)) {
    if (isLarge(f)) n++;
  }
  return n;
}
