/**
 * A JavaScript module with Flow annotations: forms TypeScript's parser takes (a typed parameter, `import type`, a return
 * type) and forms it rejects (a cast, an exact object, a variance, `?T`, `opaque type`, `declare`, `import typeof`,
 * type arguments of a construction).
 *
 * @flow strict
 */
import typeof Self from './candidate';
import type {Shape} from './shapes';

export type Item = {|
  +price: number,
  qty?: number,
|};
opaque type Cents = number;
declare function trace(message: string): void;

const seen = new Map<string, number>();

function cents(value: number): Cents {
  return ((Math.round(value * 100): any): Cents);
}

export function total(items: $ReadOnlyArray<Item>, limit: ?number): number {
  let sum = 0;
  for (const item of items) {
    const qty = item.qty != null ? (item.qty: number) : 1;
    sum += item.price * qty;
  }
  if (limit != null && sum > limit) {
    return limit;
  }
  return (cents(sum): any) / 100;
}

export function labelOf(kind: 'a' | 'b' | null, count: number): string {
  const n = (count: number);
  if (kind === 'a') {
    return 'alpha:' + String(n);
  }
  if (kind === 'b') {
    return n > 10 ? 'beta:many' : 'beta:' + String(n);
  }
  return 'none';
}
