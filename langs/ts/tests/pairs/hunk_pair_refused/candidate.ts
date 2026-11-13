// lane hs-hunk-witness (design/hs-hunk-witness.md): hunk_pair_masked in a unit the lint refuses (`this` in a free
// function): lane B runs it by pr.mjs's refused branch, and the hunk pass holds that row as it holds a checked one
import { sink } from 'host-sink';

// an order's total is written to the sink under its label
export function total(this: unknown, o: { qty: number; label: string }): number {
  sink.note('self', typeof this);
  const base = o.qty * 3;
  const label = o.label.trim();
  sink.note('order', label);
  const named = label.length > 0 ? label : 'none';
  sink.note('named', named);
  const fee = o.qty >= 10 ? 5 : 1;
  return base + fee;
}
