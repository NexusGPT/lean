// What a bounded PASS may claim (lane hs-reach-honest, design/hs-reach-honest.md): lane B's "no difference on the inputs
// drawn" is evidence about the changed statements those inputs ran, and about no other.
//
// reachOf(row): the row's reach record from its certificate (lane B's bound.search.statements, exec/run.mjs): the
// changed statements targeted, how many a compared input completed on the side that holds them, and the ones not
// reached (side, line); `measured: false` with why when lane B ran and made no such count. null when lane B left no
// bound (a ledger row, an intake row, a unit that never ran). `mapLine(side, line)` maps a line of the file lane B ran
// to the file's own (a component's emitted module to the component).
import { broken } from './break.mjs';

const LISTED = 24; // the lines not reached a row names; the rest counted

export function reachOf(row, mapLine = null) {
  const B = row?.certificate?.lanes?.B, bound = B?.bound;
  if (!bound || typeof bound !== 'object') return null;
  const st = bound.search?.statements ?? bound.reach; // the search's count, or the module unit's (exec/run.mjs runModuleUnit)
  if (!st) return { measured: false, why: bound.search ? `the search ran with no statement targets (${bound.search.stop ?? 'no stop named'})` : 'lane B made no search record' };
  const all = (st.notReached ?? []).map((x) => ({ ...x, line: mapLine ? mapLine(x.side, x.line) : x.line }));
  // (m-hard-ask) the statements an input completed, named as the ones not reached are (side, line through mapLine), capped
  // alike with a count of the rest. LEAN_BREAK=reach-completed: counts alone, as before
  const done = broken('reach-completed') || !Array.isArray(st.completed) ? null : st.completed.map((x) => ({ side: x.side, line: mapLine ? mapLine(x.side, x.line) : x.line }));
  return { targets: Number(st.targets) || 0, reached: Number(st.reached) || 0, ...(done ? { completed: done.slice(0, LISTED) } : {}), ...(done && done.length > LISTED ? { moreCompleted: done.length - LISTED } : {}), ...(st.notReached ? { notReached: all.slice(0, LISTED) } : {}), ...(all.length > LISTED ? { moreNotReached: all.length - LISTED } : {}), ...(bound.unreached ? { noRun: true } : {}) };
}

// reachRule(row, { component }): a PASS-bounded row whose reach record does not cover every changed statement is ASK
// `changed code the runs never reached`, the count and the lines not reached named, never the same: some changed
// statement no compared input completed (a parent's removed one by the parent's run, a candidate's by the
// candidate's), the change holds no statement lane B marks (targets 0: a parameter default, a class field, a concise
// arrow body), or lane B made no count. Every other verdict keeps its own (a WITNESS shows a difference whatever else
// ran; PASS-proved and PASS-typed rest on no input; PASS-decided enumerates a finite component). A component's rows
// are rows (`component`: its reason says the server render runs no browser path). LEAN_BREAK=hs-reach-honest (or its
// first form, hs-components-unreached): every PASS-bounded kept, the reach record kept.
export function reachRule(row, { component = false } = {}) {
  const r = row.reach;
  if (row.verdict !== 'PASS-bounded' || !r || broken('hs-reach-honest') || broken('hs-components-unreached')) return row;
  // (lane m-hard-ask, design/no-run-change.md) no changed statement and the unit's runtime text equal on both sides (its
  // own text, comments, whitespace and its `export` word dropped; check.mjs unitRunEqual): the change runs nothing of the
  // unit (a changed line outside its text, a separator after it, the export word), so no run is owed. The row is decided
  // by that syntax comparison, as an emit byte-equal on both sides is: PASS-typed. LEAN_BREAK=no-run-change: ASK, as before
  if (!(r.targets > 0) && r.measured !== false && row.certificate?.unitRunEqual === true && !broken('no-run-change')) {
    if (!broken('reach-completed')) { row.before = row.verdict; row.reachCase = 'no-run-change'; } // (m-hard-ask) the verdict before, and the case
    row.verdict = 'PASS-typed';
    row.reason = 'no executable change: the unit\'s own text, comments, whitespace and its export word dropped, is equal on both sides' + (row.reason ? `; ${row.reason}` : '');
    return row;
  }
  const lines = (r.notReached ?? []).map((x) => `${x.side} ${x.line}${x.nested ? ' (nested)' : ''}`).join(', ') + (r.moreNotReached ? ` and ${r.moreNotReached} more` : '');
  const why = r.measured === false ? `lane B made no count of the changed statements its inputs completed (${r.why})`
    : !(r.targets > 0) ? 'the change holds no statement lane B marks, so no run says it was evaluated'
    : r.reached < r.targets ? `${r.reached} of ${r.targets} changed statement(s) completed on an input${lines ? `; not reached: ${lines}` : ''}`
    : null;
  if (!why) return row;
  // (m-hard-ask) the verdict before reachRule and which of its cases applied: `unmeasured` (lane B made no count),
  // `no-targets` (the change holds no statement lane B marks), `not-all-reached` (some target no input completed).
  // LEAN_BREAK=reach-completed: neither field, as before
  if (!broken('reach-completed')) { row.before = row.verdict; row.reachCase = r.measured === false ? 'unmeasured' : !(r.targets > 0) ? 'no-targets' : 'not-all-reached'; }
  row.verdict = 'ASK';
  row.reason = `changed code the runs never reached: ${why}${component ? ' (the server render and the render run no browser path)' : ''}` + (row.reason ? `; ${row.reason}` : '');
  return row;
}
