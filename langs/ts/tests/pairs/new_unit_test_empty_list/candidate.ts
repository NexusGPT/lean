// (lane hs-newcode-tests) a unit no parent holds whose input is of a type lean cannot read (a stand-in: lean's handle):
// the answer of a call on it holds a list the unit reads the length of. A draw answers that member from the world's
// untyped menu (a handle, null, an empty list, ...) by its seed and its path, and a handle read as a list holds lean's
// drawn elements on every run (fake.mjs listSize). On seed 1 no draw's menu answers `pending` empty, so the branch
// taken on no element is reached only when the writer's search answers the list empty (design/hs-newcode-tests.md)
import type { Ledger } from './ledger-types';
export function openCount(ledger: Ledger, day: number): string {
  const page = ledger.page(day);
  page.flush(day);
  if (page.pending.length === 0) {
    return 'closed';
  }
  return `open ${page.pending.length}`;
}
