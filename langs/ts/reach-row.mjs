// What a bounded PASS may claim (lane hs-reach-honest, design/hs-reach-honest.md): lane B's "no difference on the inputs
// drawn" is evidence about the changed statements those inputs ran, and about no other.
//
// reachOf(row): the row's reach record from its certificate (lane B's bound.search.statements, exec/run.mjs): the
// changed statements targeted, how many a compared input completed on the side that holds them, and the ones not
// reached (side, line); `measured: false` with why when lane B ran and made no such count. null when lane B left no
// bound (a ledger row, an intake row, a unit that never ran). `mapLine(side, line)` maps a line of the file lane B ran
// to the file's own (a component's emitted module to the component).
const LISTED = 24; // the lines not reached a row names; the rest counted

export function reachOf(row, mapLine = null) {
  const B = row?.certificate?.lanes?.B, bound = B?.bound;
  if (!bound || typeof bound !== 'object') return null;
  const st = bound.search?.statements ?? bound.reach; // the search's count, or the module unit's (exec/run.mjs runModuleUnit)
  if (!st) return { measured: false, why: bound.search ? `the search ran with no statement targets (${bound.search.stop ?? 'no stop named'})` : 'lane B made no search record' };
  const all = (st.notReached ?? []).map((x) => ({ ...x, line: mapLine ? mapLine(x.side, x.line) : x.line }));
  return { targets: Number(st.targets) || 0, reached: Number(st.reached) || 0, ...(st.notReached ? { notReached: all.slice(0, LISTED) } : {}), ...(all.length > LISTED ? { moreNotReached: all.length - LISTED } : {}), ...(bound.unreached ? { noRun: true } : {}) };
}
