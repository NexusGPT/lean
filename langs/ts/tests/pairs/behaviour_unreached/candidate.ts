import { touch, type Rec } from './touch';
// a checksum no search inverts: the branch under it is reached by one string in ten thousand, which no draw and no
// change of the input search spells (the meet probes see a computed number against a literal, not an input leaf)
const checksum = (s: string): number => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 10007, 7);

export function total(rec: Rec, k: number): number {
  const base = rec.tags.length;
  if (checksum(rec.tags[0] ?? '') === 7919) {
    return -2;
  }
  touch(rec);
  rec.tags.push('seen');
  return base + k;
}
