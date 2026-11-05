// A unit whose declared parameter type lean cannot read (a package type with no declarations in the checkout): no drawn
// input is one of it; lane B shapes a draw by the unit's own reads (a record with a `tiers` list, its entries with `min`
// and `rate`), and no draw or search meets the amount with a tier's minimum, the boundary the change moves. The
// repository's own test calls it with a real table at that boundary (candidate.test.ts): that call is the unit's first
// input (lane w9cz, exec/observed.mjs), and the moved boundary shows on it.
import type { TierTable } from '@acme/tiers';

export function rateFor(table: TierTable, amount: number): number {
  const tiers = (table as { tiers?: unknown }).tiers;
  if (!Array.isArray(tiers)) return -1;
  let rate = 0;
  for (const t of tiers as { min: number; rate: number }[]) if (amount >= t.min) rate = t.rate;
  return rate;
}
