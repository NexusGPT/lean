// What a bounded PASS may claim (lane hs-reach-honest, design/hs-reach-honest.md): lane B's "no difference on the inputs
// drawn" is evidence about the changed statements those inputs ran, and about no other.
//
// reachOf(row): the row's reach record from its certificate (lane B's bound.search.statements, exec/run.mjs): the
// changed statements targeted, how many a compared input completed on the side that holds them, and the ones not
// reached (side, line); `measured: false` with why when lane B ran and made no such count. null when lane B left no
// bound (a ledger row, an intake row, a unit that never ran). `mapLine(side, line)` maps a line of the file lane B ran
// to the file's own (a component's emitted module to the component).
import { TARGET_LIMIT } from './exec/target-facts.mjs';
import { broken } from './break.mjs';

const LISTED = 24; // the lines not reached a row names; the rest counted

// (lane m-catch-deleted-change, design/completing-floor.md) the floor of completing inputs: a bounded PASS whose changed
// statements were all completed, but one of them by fewer inputs than this floor (the smaller of the floor and the inputs
// drawn), says "no difference" on a handful of runs of the change: it asks, naming the count. The count is the row's
// reach.completing.min, read from lane B's behaviour record (the statements whose status is 'agree': the records agree on
// the inputs that complete them); a row with no such record (a module unit, a covered-by row) has no count and no floor.
// A constant of design/constants.md; LEAN_COMPLETING_FLOOR=<n> sets it (0: no floor). LEAN_BREAK=completing-floor: no count, no floor
export const COMPLETING_FLOOR = 5; // the floor is the smaller of it and the inputs PLANNED (lane B's n), never the inputs that ran: a cut that ended the draws leaves it whole
export const completingFloor = () => { const v = process.env.LEAN_COMPLETING_FLOOR; return v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : COMPLETING_FLOOR; };
function completingOf(row, mapLine) {
  const bound = row?.certificate?.lanes?.B?.bound;
  const ms = broken('module-statement-count') ? [] : (bound?.reach?.statements ?? []).filter((x) => x && Number.isFinite(x.loads)); // (design/module-statement-count.md) a module unit: the compared loads that completed each changed statement
  const st = ms.length ? ms.map((x) => ({ side: x.side, line: x.line, inputs: x.loads })) : (bound?.behaviour?.statements ?? []).filter((x) => x && x.status === 'agree' && Number.isFinite(x.inputs));
  if (!st.length) return null;
  const drawn = (ms.length ? Number(row?.clockCuts?.ran ?? bound.clockCuts?.ran) : Number(bound.behaviour?.inputs?.drawn)) || Number(bound.n) || null, planned = Number(bound.n) || drawn;
  // a cut ended the draws: fewer inputs ran than were planned, or a clock cut / a budget skipped some
  const cut = (drawn && planned && drawn < planned) || Number(row?.clockCuts?.inputs ?? bound.clockCuts?.inputs) > 0 || !!bound.budgetSkipped || Number(bound.skipped?.inputs) > 0 || !!bound.drawsCut;
  return { min: Math.min(...st.map((x) => x.inputs)), ...(drawn ? { drawn } : {}), ...(planned ? { planned } : {}), ...(cut ? { cut: true } : {}), statements: st.slice(0, LISTED).map((x) => ({ side: x.side, line: mapLine ? mapLine(x.side, x.line) : x.line, inputs: x.inputs })), ...(st.length > LISTED ? { more: st.length - LISTED } : {}) };
}
function floorRule(row) {
  const c = row.reach?.completing;
  if (!c || c.of || broken('completing-floor') || row.verdict !== 'PASS-bounded') return row;
  const floor = Math.min(completingFloor(), c.planned ?? c.drawn ?? Infinity);
  if (!(c.min < floor)) { if (c.min < completingFloor() && c.min === c.planned) c.words = `all ${c.min} inputs`; return row; } // few inputs planned and every one completed it: the pass stands and says so
  if (!broken('reach-completed')) { row.before = row.verdict; row.reachCase = 'few-inputs'; }
  row.verdict = 'ASK';
  row.reason = `compared on ${c.min} input(s) that reach the change (the floor is ${floor}${c.cut ? `; the draws were cut: ${c.drawn ?? '?'} of ${c.planned ?? '?'} ran` : ''}): ${c.statements.filter((x) => x.inputs < floor).map((x) => `${x.side} ${x.line}: ${x.inputs}`).join(', ')}` + (row.reason ? `; ${row.reason}` : '');
  return row;
}

// (m-merge-lean, design/reach-words.md) the reach record says why a changed statement stayed unreached: the searches'
// own words, read from lane B's bound (and, for a new unit, from the test writer's search record), never a new decision.
// `words`: { search: { stop, tried, kept, resumed?, turns? (per target its tries, whether it was reached, its last stop,
// the unreached first, capped) } | { ran: false }, world: { stop, tried, starts, infected, climbed, pastExit, shut? } |
// { ran: false, why }, writer? (a new unit's) }. No verdict, coverage, reason or try reads it. LEAN_BREAK=reach-words:
// no words, as before
const WORDS_TURNS = 6, WORDS_TEXT = 120;
const cut = (x) => (x === undefined || x === null ? null : String(x).slice(0, WORDS_TEXT));
function turnsOf(list) {
  const by = new Map();
  for (const t of Array.isArray(list) ? list : []) {
    if (!t || t.target === undefined) continue;
    const k = String(t.target), x = by.get(k) ?? { target: k, tried: 0, reached: false, stop: null };
    x.tried += Number(t.tried) || 0; x.reached = x.reached || !!t.reached; x.stop = cut(t.stop) ?? x.stop; by.set(k, x);
  }
  return [...by.values()].sort((a, b) => Number(a.reached) - Number(b.reached));
}
function searchWords(s) {
  if (!s || typeof s !== 'object') return { ran: false };
  const turns = turnsOf(s.resumed?.turns ?? s.turns);
  return { stop: cut(s.stop), tried: Number(s.tried) || 0, ...(s.aimed ? { aimed: s.aimed } : {}), kept: typeof s.kept === 'number' ? s.kept : Array.isArray(s.kept) ? s.kept.length : 0, ...(s.resumed ? { ...(s.resumed.stop ? { resumed: cut(s.resumed.stop) } : {}), resumedTried: Number(s.resumed.tried) || 0 } : {}), ...(turns.length ? { turns: turns.slice(0, WORDS_TURNS) } : {}), ...(turns.length > WORDS_TURNS ? { moreTurns: turns.length - WORDS_TURNS } : {}), ...(Array.isArray(s.trace) && s.trace.length ? { trace: s.trace } : {}), ...(Array.isArray(s.traceTail) && s.traceTail.length ? { traceTail: s.traceTail } : {}) }; // trace (design/search-trace.md): the tries, when the operator asked for them
}
function worldWords(w, bound, newUnit) {
  if (newUnit) return { ran: false, why: 'a new unit: the world search compares two sides' };
  if (!w || typeof w !== 'object') return { ran: false, why: cut(bound?.worldNot) ?? 'no world record' };
  // (lane m-hard-survivors-read-parity, design/phase-keeps.md) a world phase the phase-keeps gate did not start examined no
  // start: the words say it did not start, in the gate's own sentence, and count no infection (the record's notStarted,
  // or its stop for a record written before the flag). LEAN_BREAK=reach-not-started: infected 0 and "no infected start"
  if ((w.notStarted || /^not started: /.test(String(w.stop ?? ''))) && !broken('reach-not-started')) return { ran: false, why: cut(w.stop), starts: Number(w.starts) || 0 };
  const infected = (Number(w.infectedByDraws) || 0) + (Number(w.infectedByChange) || 0), past = w.pastExit ? Number(w.pastExit.climbs) || 0 : 0;
  return { stop: cut(w.stop), tried: Number(w.tried) || 0, starts: Number(w.starts) || 0, infected, climbed: Number(w.climbed) || 0, pastExit: past, ...(w.pastExit ? { reachedChange: Number(w.pastExit.reachedChange) || 0 } : {}), ...(!infected && !w.pastExit && Number(w.starts) > 0 ? { shut: 'no infected start, and a draw ran the change: no climb' } : {}) };
}
export function reachWords(row) {
  const bound = row?.certificate?.lanes?.B?.bound, newUnit = !!row?.certificate?.newUnit;
  if (!bound || typeof bound !== 'object') return null;
  const words = { search: searchWords(bound.search), world: worldWords(bound.world, bound, newUnit) };
  // (design/phase-keeps.md) a kill at lane B's bound past the draws: the phase it cut, the input it was on, the bound that
  // ended it (bound.laterPhaseCut); the draws' result is the row's, and the words say which phase did not finish
  const pc = bound.laterPhaseCut; if (pc && typeof pc === 'object') words.cut = { phase: cut(pc.phase), input: pc.input ?? null, bound: cut(pc.bound) };
  if (newUnit) {
    const recs = Array.isArray(row.records) ? row.records : row.certificate.newUnit.records ?? [];
    const t = recs.find((x) => x && x.kind === 'new:proposed-test' && x.search);
    words.writer = t ? { ...searchWords(t.search), ...(typeof t.search.statements === 'number' ? { statements: t.search.statements, completed: Number(t.search.completed) || 0 } : {}) } : { ran: false };
  }
  return words;
}
export function reachOf(row, mapLine = null) {
  const r = reachCore(row, mapLine);
  if (r && !broken('reach-words')) { const w = reachWords(row); if (w) r.words = w; }
  if (r && !broken('completing-floor')) { const c = completingOf(row, mapLine); if (c) r.completing = c; }
  { const ms = row?.certificate?.lanes?.B?.bound?.reach?.statements; if (r && Array.isArray(ms) && !broken('module-statement-count')) r.statements = ms.slice(0, LISTED).map((x) => ({ ...x, line: mapLine ? mapLine(x.side, x.line) : x.line })); } // (design/module-statement-count.md) a module unit: the compared loads that completed each changed statement
  const bound = row?.certificate?.lanes?.B?.bound;
  if (r && r.reached < r.targets && !broken('reach-target-record')) {
    const module = bound.reach?.statements, st = bound.behaviour?.statements;
    const fallback = bound.search?.statements ?? bound.reach;
    const rows = module ?? st ?? (fallback ? [...(fallback.notReached ?? []).map(x => ({...x,inputs:0})), ...(fallback.completed ?? []).map(x => ({...x,inputs:null}))] : null);
    if (Array.isArray(rows)) {
      const searches = [bound.search, ...(bound.observed?.late?.searches ?? [])].filter(Boolean);
      const targeted = new Map();
      for (const s of searches) for (const [id,n] of Object.entries(s.targetTries ?? {})) targeted.set(id,(targeted.get(id) ?? 0)+n);
      const turns = new Map();
      for (const s of searches) for (const t of turnsOf(s.resumed?.turns ?? s.turns)) {
        const prev = turns.get(t.target);
        turns.set(t.target, {ran:true, tried:t.tried + (prev?.tried ?? 0), stop:t.stop});
      }
      r.statements = rows.slice(0,TARGET_LIMIT).map(x => {
        const line = n => mapLine ? mapLine(x.side,n) : n;
        const d = x.target ?? {};
        const {id, ...facts} = d;
        const inputs = module ? x.loads : facts.inputs ?? (x.search ? null : x.inputs);
        const entry = {...(module ? x : {}), ...facts, side:x.side, line:line(x.line), kind:facts.kind ?? x.kind ?? 'not known', inputs};
        if (x.status === 'built') entry.builtNotCalled = {line:line(x.inner?.[0] ?? x.line)};
        if (!inputs || x.status === 'built') {
          const guard = facts.guard ?? x.guard;
          entry.guard = guard ? {...guard, line:line(guard.line)} : null;
          entry.everyInputThrew = facts.everyInputThrew ?? x.everyInputThrew ?? null;
          entry.firstThrow = facts.firstThrow ?? x.firstThrow ?? null;
          const tried = targeted.get(id) ?? turns.get(id)?.tried;
          const stop = searches.at(-1)?.resumed?.stop ?? searches.at(-1)?.stop;
          entry.search = {ran:tried !== undefined ? tried > 0 : module || !searches.some(s => s.tried) ? false : null,
            ...(tried !== undefined ? {tried} : {}), why:module ? 'module evaluations' : cut(turns.get(id)?.stop ?? stop ?? 'no target search record')};
        }
        return entry;
      });
      const total = Math.max(r.targets,rows.length);
      if (total > r.statements.length) r.omittedStatements = {count:total - r.statements.length, reason:rows.length >= TARGET_LIMIT ? 'target record limit' : 'target locations unavailable'};
    }
  }
  return r;
}
function reachCore(row, mapLine = null) {
  const B = row?.certificate?.lanes?.B, bound = B?.bound;
  if (!bound || typeof bound !== 'object') return null;
  const st = bound.search?.statements ?? bound.reach; // the search's count, or the module unit's (exec/run.mjs runModuleUnit)
  if (!st) return { measured: false, why: bound.search ? `the search ran with no statement targets (${bound.search.stop ?? 'no stop named'})` : 'lane B made no search record' };
  const all = (st.notReached ?? []).map((x) => ({ ...x, line: mapLine ? mapLine(x.side, x.line) : x.line }));
  // (m-hard-ask) the statements an input completed, named as the ones not reached are (side, line through mapLine), capped
  // alike with a count of the rest. LEAN_BREAK=reach-completed: counts alone, as before
  const done = broken('reach-completed') || !Array.isArray(st.completed) ? null : st.completed.map((x) => ({ side: x.side, line: mapLine ? mapLine(x.side, x.line) : x.line }));
  // (lane m-reach-reach-agree, design/reach-agree.md) a changed statement that builds a function and completed, while no
  // run called the function it built (exec/behaviour.mjs status 'built': its changed inner lines never ran), is no reached
  // statement: the reach record took the building statement for the changed code. Each such statement leaves the count
  // and is named among the ones not reached, by its first inner line. LEAN_BREAK=reach-built-inner: counted reached, as before
  const built = broken('reach-built-inner') ? [] : (bound.behaviour?.statements ?? []).filter((x) => x && x.status === 'built');
  const builtNot = built.map((x) => ({ side: x.side, line: mapLine ? mapLine(x.side, Array.isArray(x.inner) && x.inner.length ? (typeof x.inner[0] === 'object' ? x.inner[0].line : x.inner[0]) : x.line) : (Array.isArray(x.inner) && x.inner.length ? (typeof x.inner[0] === 'object' ? x.inner[0].line : x.inner[0]) : x.line), built: true }));
  if (builtNot.length) all.push(...builtNot);
  return { targets: Number(st.targets) || 0, reached: Math.max(0, (Number(st.reached) || 0) - builtNot.length), ...(builtNot.length ? { builtNotCalled: builtNot.length } : {}), ...(done ? { completed: done.slice(0, LISTED) } : {}), ...(done && done.length > LISTED ? { moreCompleted: done.length - LISTED } : {}), ...(st.notReached ? { notReached: all.slice(0, LISTED) } : {}), ...(all.length > LISTED ? { moreNotReached: all.length - LISTED } : {}), ...(bound.unreached ? (!broken('reach-norun-agree') && (Number(st.reached) || 0) > 0 ? { noRunDropped: `the changed statements' own probes completed ${Number(st.reached) || 0} of ${Number(st.targets) || 0} on an input; the exit record (no run ran the changed code) read the value sites' own evaluation (exec/run.mjs executedOf), which no run set: the probes are the record of the changed code` } : { noRun: true }) : {}) };
}

// (lane m-catch-deleted-change, design/same-keys.md) every row with a bounded PASS says what it rests on: its clock cuts
// (clockCuts: the inputs a clock cut on a side, zero counts when nothing was cut) and its K (reach.completing: the inputs
// that complete a changed statement; for a module unit the module evaluations both sides observed in full, `of` naming
// them: no floor reads them), or says in words why it has none (clockCuts.recorded false with why; completingWhy). No
// verdict changes. A PASS-typed row draws nothing and has neither. LEAN_BREAK=same-keys: as before
export function sameKeys(row) {
  if (!row || row.verdict !== 'PASS-bounded' || broken('same-keys')) return row;
  const bound = row.certificate?.lanes?.B?.bound;
  const cc = row.clockCuts;
  if (!cc || !Number.isFinite(cc.inputs)) {
    const why = row['covered-by'] ? `covered by ${row['covered-by']}: its enclosing unit's run decides, this unit kept no record of its own` : !bound ? 'lane B kept no bound for this row, so no count of its clock cuts' : 'lane B kept no count of the inputs a clock cut for this row';
    row.clockCuts = { recorded: false, why, ...(cc ?? {}) };
  }
  const k = row.reach?.completing;
  if (!k) {
    const done = row.clockCuts?.completedBoth;
    if (row.unit === '(module)' && row.reach && Number.isFinite(done)) row.reach.completing = { min: done, drawn: row.clockCuts.ran ?? null, of: 'module evaluations both sides observed in full' };
    else row.completingWhy = row['covered-by'] ? `covered by ${row['covered-by']}: its enclosing unit's inputs decide` : !row.reach ? 'no reach record for this row' : row.unit === '(module)' ? 'the module unit kept no count of evaluations both sides observed in full' : 'lane B kept no behaviour record of the inputs that complete the changed statements (no statement of the change was marked, or the record is off)';
  }
  return row;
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
  if (broken('hs-reach-honest') || broken('hs-components-unreached')) return row;
  // (lane m-reach-reach-agree) the exit record (bound.unreached, kept as noRun: no run, drawn or searched, ran the changed
  // code) against a witness: the witness's two runs differ, so a run reached the change; the exit record came from the
  // draws that left early and the row keeps the witness, saying so. LEAN_BREAK=reach-norun-agree: noRun kept, as before
  if (row.verdict === 'WITNESS' && r?.noRun && !broken('reach-norun-agree')) { delete r.noRun; r.noRunDropped = 'a witness: its runs differ, so a run reached the changed code; the exit record named the draws that left before it'; return row; }
  // (lane m-reach-reach-agree) a bounded PASS with no reach record says nothing of what its inputs ran: lean asks.
  // A nested unit covered by its enclosing one is no decision of its own. LEAN_BREAK=reach-required: kept, as before
  if (row.verdict === 'PASS-bounded' && !r && !row['covered-by'] && !broken('reach-required')) {
    row.before = row.verdict; row.reachCase = 'no-record'; row.verdict = 'ASK';
    row.reason = 'changed code the runs never reached: lane B left no reach record, so no run says the changed code ran' + (row.reason ? `; ${row.reason}` : '');
    return row;
  }
  if (row.verdict !== 'PASS-bounded' || !r) return row;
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
  const whys = (r.statements ?? []).filter((x) => x.why).map((x) => `${x.side} ${x.line}: ${x.why}`).join('; '); // (design/module-statement-count.md) a module unit's statement no compared load completed: why it did not run
  const why = r.measured === false ? `lane B made no count of the changed statements its inputs completed (${r.why})`
    : !(r.targets > 0) ? 'the change holds no statement lane B marks, so no run says it was evaluated'
    : r.reached < r.targets ? `${r.reached} of ${r.targets} changed statement(s) completed on an input${lines ? `; not reached: ${lines}` : ''}${whys ? `; why: ${whys}` : ''}${r.builtNotCalled ? ` (${r.builtNotCalled} of them build a function no run called)` : ''}`
    : null;
  if (!why) return floorRule(row);
  // (m-hard-ask) the verdict before reachRule and which of its cases applied: `unmeasured` (lane B made no count),
  // `no-targets` (the change holds no statement lane B marks), `not-all-reached` (some target no input completed).
  // LEAN_BREAK=reach-completed: neither field, as before
  if (!broken('reach-completed')) { row.before = row.verdict; row.reachCase = r.measured === false ? 'unmeasured' : !(r.targets > 0) ? 'no-targets' : 'not-all-reached'; }
  row.verdict = 'ASK';
  row.reason = `changed code the runs never reached: ${why}${component ? ' (the server render and the render run no browser path)' : ''}` + (row.reason ? `; ${row.reason}` : '');
  return row;
}
