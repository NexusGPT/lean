// lane hs-hunk-witness (design/hs-hunk-witness.md): the pull request names the rate (a declaration of its own, line 8)
// and the total uses it (line 14): the declaration's hunk put back alone leaves `rate` undeclared, so its pair differs
// only by a ReferenceError the head does not throw, which is no behaviour change of the declaration
import { sink } from 'host-sink';

// an order's total is written to the sink under its label
export function total(o: { qty: number; label: string }): number {
  const rate = 3;
  const label = o.label.trim();
  sink.note('order', label);
  const named = label.length > 0 ? label : 'none';
  sink.note('named', named);
  const fee = o.qty > 10 ? 5 : 1;
  return o.qty * rate + fee;
}
