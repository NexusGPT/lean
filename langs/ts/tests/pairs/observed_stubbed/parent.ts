// A unit called by a test that stubs the world around the call (candidate.test.ts mocks ./rates): the runner model
// did not run such a file for the PR-test records; under the observation (lane w9cz) it runs, the call's arguments are
// recorded by value with the requests the call made, and the replay runs on both sides under lean's world, admitted.
// The parameter's type lean cannot read; the draws it shapes by usage never meet an item's quantity with the bulk line.
import type { Cart } from '@acme/cart';
import { rateOf } from './rates';

export function total(cart: Cart): number {
  const c = cart as { items?: unknown; bulk?: number };
  if (!Array.isArray(c.items)) return -1;
  let sum = 0;
  for (const it of c.items as { code: string; qty: number }[]) sum += rateOf(it.code) * it.qty * (it.qty >= (c.bulk ?? 0) ? 1 : 2);
  return sum;
}
