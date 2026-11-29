import { Store } from './store-gen';

// a unit that tests members of untyped answers for truth (guarding no change), and whose changed compare sits behind a
// gate no meet opens (a remainder of a product), so the search spends its whole bound
export function pack(id: string, n: number): number {
  const info = Store.describe(id);
  let out = 0;
  if (info.storage || info.instanced) out += 2;
  if (info.shared && info.items) out += 4;
  const other = Store.other(id);
  if (other.open || other.closed) out += 8;
  if (((n * 7919) % 104729) === 5) {
    if (n <= 10) out = 1;
  }
  return out;
}
