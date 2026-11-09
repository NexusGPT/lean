// (lane hs-typed-world) the unit reads what a project file's package calls answer: a count (a number only when the
// hook's second overload is read, its generic instantiated by the fetcher), and two boxes defined by one factory
import { useCount, useOpener, useLimit } from './hooks';

export function budget(n: number): number {
  const count = useCount();
  const box = useLimit();
  if (typeof count !== 'number' || typeof box.limit !== 'number' || count <= 0 || box.limit <= 0) return -1;
  return count + box.limit - n;
}

export function opened(n: number): number {
  const box = useOpener();
  if (typeof box.open !== 'function') return -1;
  const r = box.open(n);
  if (typeof r !== 'number' || r < 1) return -2;
  return r + 1;
}
