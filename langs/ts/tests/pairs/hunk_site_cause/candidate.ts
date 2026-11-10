// lane hs-edit-cause (design/hs-edit-cause.md): two edits, the scale (effective: every input with a count other than
// zero writes another total) and the write's quoting (no behaviour: the same text); the difference shows at the write
import { sink } from 'host-sink';

// a count's total is written to the sink under its label
export function report(o: { count: number; label: string }): void {
  const total = o.count * 3;
  const label = o.label.trim();
  sink.write("total", label, total);
}
