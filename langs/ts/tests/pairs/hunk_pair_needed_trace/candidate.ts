// lane hs-hunk-witness (design/hs-hunk-witness.md): the pull request declares a scale (line 8) and passes it to the
// sink (line 12): the declaration's hunk put back alone leaves `scale` undeclared, so the reverted head throws before
// the sink's call and its pair's first difference is that call (a trace event), the ReferenceError later, in the outcome
import { sink } from 'host-sink';

// an order's total is written to the sink under its label
export function total(o: { qty: number; label: string }): number {
  const scale = 2;
  const label = o.label.trim();
  sink.note('order', label);
  const named = label.length > 0 ? label : 'none';
  sink.note('named', named, scale);
  const fee = o.qty > 10 ? 5 : 1;
  return o.qty * 2 + fee;
}
