import { touch, type Rec } from './touch';

export function total(rec: Rec, k: number): number {
  const base = rec.tags.length;
  touch(rec);
  rec.tags.push('seen');
  return base + (k + k);
}
