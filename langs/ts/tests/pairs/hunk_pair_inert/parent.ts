// lane hs-hunk-witness (design/hs-hunk-witness.md): two hunks in one function, the first the pull request's intended
// change (the unit price, every order), the second the bulk fee's test written the other way round (10 < qty for
// qty > 10): the same behaviour, so its hunk pair finds no difference and the row keeps no second finding
import { sink } from 'host-sink';

// an order's total is written to the sink under its label
export function total(o: { qty: number; label: string }): number {
  const base = o.qty * 2;
  const label = o.label.trim();
  sink.note('order', label);
  const named = label.length > 0 ? label : 'none';
  sink.note('named', named);
  const fee = o.qty > 10 ? 5 : 1;
  return base + fee;
}
