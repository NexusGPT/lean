// lane hs-hunk-witness (design/hs-hunk-witness.md): two hunks in one function, the first the pull request's intended
// change (the unit price, every order), the second a change at another place (the bulk fee's bound, an order of ten
// alone); both flow into the one total, so lane B's every difference is at the return and goes to the first hunk
import { sink } from 'host-sink';

// an order's total is written to the sink under its label
export function total(o: { qty: number; label: string }): number {
  const base = o.qty * 3;
  const label = o.label.trim();
  sink.note('order', label);
  const named = label.length > 0 ? label : 'none';
  sink.note('named', named);
  const fee = o.qty >= 10 ? 5 : 1;
  return base + fee;
}
