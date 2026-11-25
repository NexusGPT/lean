// behaviour-record/v1 (design/w9ct-behaviour-records.md): one record of what a unit does per version, written by both
// evidence paths from the same observation (run.mjs observe) and the same probes (search.mjs reachTable, branchTable):
// per drawn input, whether the declared types admitted it, what the unit returned or threw, the statements its call
// completed and the branch outcomes it took, whether it asked the world. The differential compares two records; a unit
// no parent holds has one record, which the test writer prints. Three readers below: the statement table (which inputs
// complete each statement and which of them separate the records), the gap reason (one text in both paths for a
// statement no input completes) and the summary each output carries. No answer is generated here.
// LEAN_BREAK=behaviour-record: no record is written on either path; LEAN_BREAK=behaviour-gaps: no gap is named
import { rememberTargets, noteTargetObservation, targetFacts, TARGET_LIMIT } from './target-facts.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';

export const SCHEMA = 'behaviour-record/v1';
export const recordOn = () => !broken('behaviour-record');
export const gapsOn = () => recordOn() && !broken('behaviour-gaps');
const GAPS = 12; // the gaps a summary lists at most (the rest counted)

// `statements`: search.mjs reachTable entries ({ id, line, endLine, text, start, end }) of the unit, `branches`: the
// branchTable entries probed in it; `tag` keys the hits (`C:s3`, `P:4T`) as search.mjs probeKeys does
// `changed`: the side's changed lines (the differential), or null for every line (a unit no parent holds); a changed line
// inside a function a statement builds without running it (a concise arrow: `onAction: ({ event }) => handleRate(…)`)
// is the statement's `inner` line: the statement's point completing says the value was built, not that the line ran
export function beginRecord({ unit, file, side, leanHead = 'unknown', seed = 1, tag = 'C', statements = [], branches = [], changed = null }) {
  if (!recordOn()) return null;
  let source;
  const inner = innerLines(file, statements, changed, sf => { source = sf; });
  const record = { schema: SCHEMA, unit, file, side, leanHead, seed, tag,
    statements: statements.map((r) => ({ id: `${tag}:s${r.id}`, line: r.line, endLine: r.endLine ?? r.line, text: String(r.text ?? '').split('\n')[0].slice(0, 80), inner: inner.get(r.id) ?? [] })),
    branches: branches.filter((e) => e.probe !== false).map((e) => ({ k: e.k, line: e.cond?.[0] ?? null, text: String(e.text ?? '').split('\n')[0].slice(0, 80), mode: e.mode, arms: e.arms })),
    inputs: [], stops: [] };
  if (source && !broken('reach-target-record')) rememberTargets(record, source, statements, branches);
  return record;
}
// the lines of each statement that lie in a concise arrow or function expression nested in it: code the statement builds
// and hands on, run only when something calls it (search.mjs reachTable counts a nested *statement* apart, through blocks
// and function bodies; an expression body has no statement, so its lines stay the holder's own)
function innerLines(file, statements, changed, parsed) {
  const out = new Map();
  if (!statements.length || !statements.some((r) => r.start !== undefined)) return out;
  let sf; try { sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS); } catch { return out; }
  parsed(sf);
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const spans = []; // every concise arrow body: its lines and the arrow's text
  const walk = (n) => { if ((ts.isArrowFunction(n) && !ts.isBlock(n.body))) spans.push({ from: lineOf(n.body.getStart(sf)), to: lineOf(n.body.end), start: n.getStart(sf), end: n.end, text: n.getText(sf).split('\n')[0].slice(0, 60) }); ts.forEachChild(n, walk); };
  walk(sf);
  for (const r of statements) {
    if (r.start === undefined) continue;
    const lines = [];
    for (const sp of spans) {
      if (sp.start < r.start || sp.end > r.end) continue; // inside this statement (its own first line included: the arrow may sit on it)
      for (let L = sp.from; L <= sp.to; L++) if ((changed === null || changed.has(L)) && !lines.some((x) => x.line === L)) lines.push({ line: L, text: sp.text });
    }
    if (lines.length) out.set(r.id, lines);
  }
  return out;
}
// the outcome as the record keeps it: what the call returned or threw (rendered), or the harness stop that ended it
const outcomeOf = (observation) => (!observation ? { harness: 'not run' } : observation.harness ? { harness: observation.harness } : Object.hasOwn(observation.outcome ?? {}, 'threw') ? { threw: observation.outcome.threw, ...(observation.outcome.threw && typeof observation.outcome.threw === 'object' && observation.outcome.threw.$at ? { thrownAt: observation.outcome.threw.$at } : {}) } : { returned: observation.outcome?.returned }); // (lane m-hard-survivors, design/thrown-record.md) thrownAt: where it threw, the record's only
const errorText = (e) => (e && typeof e === 'object' ? `${e.$error ?? 'Error'}${e.message ? ': ' + String(e.message).slice(0, 80) : ''}` : String(e ?? '').slice(0, 80));
// (lane m-hard-survivors, design/thrown-record.md) the first thrown error of an entry, with where it threw when the record holds it: `TypeError: Cannot read properties of null (reading 'width') at src/x.js:12 (repository)`
// LEAN_BREAK=thrown-record: the class alone, as before
const firstThrown = (entry) => { const e = entry.outcome.threw, at = broken('thrown-record') ? null : entry.outcome.thrownAt; if (!at) return errorText(e); const msg = e && typeof e === 'object' && !e.message && at.message ? `${e.$error ?? 'Error'}: ${String(at.message).slice(0, 80)}` : errorText(e); const stand = at.standIn ?? null; return (at.file ? `${msg} at ${at.file}${at.kind === 'repository' ? '' : ':' + at.line} (${at.kind})` : msg) + (stand ? `; ${stand}` : ''); }; // a repository file runs as lean compiles it (no source map), so its frame line is no source line and is left out
// one input of a record: `hits` is the side's probe hits after the call (env.siteState.hits), `admitted` the declared
// types' verdict on the input ('yes', 'no', 'stand-in', 'unknown'), `asked` whether the call reached the world
export function inputEntry(record, { i, family = null, step = null, args = null, receiver = null, admitted = 'unknown', observation = null, hits = null, asked = false, via = null, differs = null }) {
  if (!record) return null; // LEAN_BREAK=behaviour-record: nothing is written
  const ids = new Set(record.statements.map((s) => s.id));
  const completed = hits ? record.statements.filter((s) => hits.has(s.id)).map((s) => s.id) : null;
  const taken = hits ? [...hits].filter((h) => !ids.has(h) && h.startsWith(`${record.tag}:`)) : null;
  return { i, family, step, args, receiver, admitted, outcome: outcomeOf(observation), completed, taken, asked, ...(via ? { via } : {}), ...(differs !== null ? { differs } : {}) };
}
export function addInput(record, entry) { if (record && entry) record.inputs.push(entry); return entry; }
export function addStop(record, kind, reason) { if (record) record.stops.push({ kind, reason }); }

// ----- the statement table: per statement of the unit, the inputs that complete it and the ones that separate -----
// `separates(entry)`: the differential, whether the sides differ on that input; `kept`: the writer's kept cases (each
// with `i` and `reached`); `mutants`: the planted mutants ({ lines, killer }) of the unit. The status of a statement:
//   unreached     no input completed it (a gap, named by gapReason)
//   witnessed     an input that completed it separates the records (the differential), or a mutant planted at its lines
//                 is told apart by a kept case (the writer)
//   agree         inputs complete it and none separates (the differential: the records agree on them)
//   missed        inputs complete it but no kept case does (the writer's bar)
//   unseparated   a kept case completes it and no mutant planted at its lines is told apart (the writer)
//   completed     a kept case completes it and no mutant was planted at its lines
export function statementTable(record, { separates = null, kept = null, mutants = null, extra = new Map() } = {}) {
  if (!record) return [];
  return record.statements.map((s) => {
    const entries = record.inputs.filter((e) => e.completed?.includes(s.id));
    const inputs = entries.map((e) => e.i), more = extra.get(s.id) ?? [];
    const separating = separates ? entries.filter(separates).map((e) => e.i) : [];
    const cases = kept ? kept.filter((c) => (c.reached ?? []).includes(s.id)).map((c) => c.i) : null;
    const planted = mutants ? mutants.filter((m) => Array.isArray(m.lines) && m.lines[0] <= s.endLine && m.lines[1] >= s.line) : null;
    const killed = planted ? planted.filter((m) => m.killer !== null && m.killer !== undefined) : null;
    let status;
    const innerRan = s.inner?.length ? innerState(record, s) : null; // 'ran' | 'never' | 'unprobed'
    if (!inputs.length && !more.length) status = 'unreached';
    else if (innerRan === 'never') status = 'built';
    else if (separates) status = separating.length ? 'witnessed' : 'agree';
    else if (kept && !cases.length) status = 'missed';
    else if (planted && planted.length) status = killed.length ? 'witnessed' : 'unseparated';
    else status = 'completed';
    const survived = planted ? planted.filter((m) => m.killer === null || m.killer === undefined).map((m) => `${m.kind}${m.was ? ` (${String(m.was).slice(0, 30)})` : ''}`) : null; // the mutants planted at its lines no kept case tells apart, by kind: a change of that kind on that line the test repeats
    return { id: s.id, side: record.side, line: s.line, endLine: s.endLine, text: s.text, ...(s.inner?.length ? { inner: s.inner, innerRan } : {}), inputs: [...inputs, ...more], separating, ...(cases ? { cases } : {}), ...(planted ? { mutants: { planted: planted.length, killed: killed.length }, survived } : {}), status };
  });
}

// whether the function a statement builds ran: a probed branch on its inner lines took an outcome on some input ('ran'),
// none did ('never'), or no branch there is probed ('unprobed': the record cannot tell)
function innerState(record, s) {
  const lines = new Set(s.inner.map((x) => x.line));
  const there = record.branches.filter((b) => lines.has(b.line));
  if (!there.length) return 'unprobed';
  const taken = new Set(record.inputs.flatMap((e) => e.taken ?? []));
  return there.some((b) => taken.has(`${record.tag}:${b.k}T`) || taken.has(`${record.tag}:${b.k}F`)) ? 'ran' : 'never';
}
// ----- the gap reason: one text in both paths for a statement no input completes -----
// read from the record alone, in this order: no drawn input admitted; the condition guarding the statement (the innermost
// probed branch whose arm holds its line) never took the outcome that leads to it; every input that took its guard left
// before it (threw, or a harness stop); every admitted input threw before it; the world left every input before it
// (w9bd's exit, when lane B carries it); a member's receiver fields it reads (new-test.mjs readsAt). Else: no probe tells.
export function gapReason(record, s, { exit = null, reads = null } = {}) {
  if (s.status === 'built' && s.inner?.length) { const x = s.inner[0]; return `no input runs line ${x.line} (\`${x.text}\`): it is inside a function the statement at line ${s.line} builds, which ${s.inputs.length} input(s) built and none called`; }
  const head = `no input completes line ${s.line} (\`${s.text}\`)`;
  if (!record) return `${head}: no record`;
  const inputs = record.inputs, admitted = inputs.filter((e) => e.admitted !== 'no'), ran = inputs.filter((e) => e.completed);
  const why = [];
  if (inputs.length && !admitted.length) why.push('no drawn input is one the declared types admit');
  else if (!inputs.length) why.push('no input was drawn');
  else {
    const guard = guardOf(record, s);
    if (guard && !guard.takenBy.length) why.push(`the condition at line ${guard.line} (\`${guard.text}\`) never took its ${guard.outcome === 'T' ? 'true' : 'false'} branch`);
    else if (guard && guard.takenBy.length) {
      const left = guard.takenBy.filter((e) => e.outcome.threw !== undefined || e.outcome.harness);
      why.push(left.length === guard.takenBy.length ? `every input that took its guard (line ${guard.line}) left before it (first: ${leftText(left[0])})` : `${guard.takenBy.length} input(s) took its guard (line ${guard.line}) and none completed it`);
    } else if (ran.length && ran.every((e) => e.outcome.threw !== undefined)) why.push(`every input threw before it (first: ${firstThrown(ran[0])})`);
    else if (ran.length && ran.every((e) => e.outcome.harness)) why.push(`every input stopped before it (first: ${ran[0].outcome.harness})`);
    else if (exit) why.push(`every input left at ${exit.file ?? '?'}:${exit.line ?? '?'}${exit.world ? ` on ${exit.world}` : ''}`);
    else if (ran.length) { // no probed condition guards it: the inputs left before it, each by its outcome
      const threw = ran.filter((e) => e.outcome.threw !== undefined), stopped = ran.filter((e) => e.outcome.harness), returned = ran.length - threw.length - stopped.length;
      why.push([threw.length ? `${threw.length} input(s) threw before it (first: ${firstThrown(threw[0])})` : null, returned ? `${returned} returned before it` : null, stopped.length ? `${stopped.length} stopped before it (first: ${stopped[0].outcome.harness})` : null].filter(Boolean).join(', '));
    } else why.push('no probe tells why');
  }
  if (reads?.length) why.push(`it reads ${reads.join(', ')}`);
  return `${head}: ${why.join('; ')}`;
}
const leftText = (e) => (e.outcome.threw !== undefined ? `threw ${firstThrown(e)}` : e.outcome.harness ?? 'left');
// the innermost probed branch whose arm holds the statement's line, with the outcome that leads to it and the inputs
// that took that outcome
function guardOf(record, s) {
  let best = null;
  for (const b of record.branches) for (const [o, arms] of Object.entries(b.arms ?? {})) for (const r of arms) {
    if (!r || !(r[0] <= s.line && s.line <= r[1])) continue;
    if (b.line === s.line && b.mode !== 'enter') continue; // a statement whose own point is its condition is not guarded by itself
    const size = r[1] - r[0]; // the innermost arm: the narrowest, and of two equal spans the one whose condition is nearer the statement
    if (!best || size < best.size || (size === best.size && (b.line ?? 0) > (best.line ?? 0))) best = { k: b.k, line: b.line, text: b.text, outcome: o, size };
  }
  if (!best) return null;
  const key = `${record.tag}:${best.k}${best.outcome}`;
  return { ...best, takenBy: record.inputs.filter((e) => e.taken?.includes(key)) };
}

// ----- the summary an output carries: the statements with their status, the gaps with their reasons -----
export function summaryOf(record, table, { exit = null, readsAt = null } = {}) {
  if (!record) return null;
  const gaps = gapsOn() ? table.filter((s) => s.status === 'unreached' || s.status === 'built').map((s) => ({ side: s.side, line: s.status === 'built' ? s.inner[0].line : s.line, reason: gapReason(record, s, { exit, reads: readsAt ? readsAt(s.line) : null }) })) : [];
  const unseparated = gapsOn() ? table.filter((s) => s.status === 'unseparated').map((s) => s.line) : [];
  const survivors = gapsOn() ? table.filter((s) => s.survived?.length).map((s) => ({ line: s.line, mutants: s.survived })) : []; // every line with a planted mutant no kept case tells apart (the unseparated lines among them)
  const inputs = { drawn: record.inputs.length, admitted: record.inputs.filter((e) => e.admitted !== 'no').length, asked: record.inputs.filter((e) => e.asked).length, ran: record.inputs.filter((e) => e.completed).length };
  const counted = (s) => ({ side: s.side, line: s.line, endLine: s.endLine, text: s.text, ...(s.inner ? { inner: s.inner.map((x) => x.line), innerRan: s.innerRan } : {}), inputs: s.inputs.length, separating: s.separating.length, ...(s.cases ? { cases: s.cases.length } : {}), ...(s.mutants ? { mutants: s.mutants } : {}), status: s.status }); // counts in the summary; the lists stay in the record
  return { schema: SCHEMA, side: record.side, statements: table.map(counted), ...(gaps.length > GAPS ? { gaps: gaps.slice(0, GAPS), moreGaps: gaps.length - GAPS } : { gaps }), unseparated, survivors, inputs };
}

// ----- the differential: two records, one per side, compared on the drawn inputs -----
// `plan`: run.mjs's search plan (searchPlan): the changed statements of each side and each side's probe tables
export function pairRecords({ unit, parent, candidate, leanHead, seed, plan }) {
  if (!recordOn() || !plan || plan.error || !plan.files) return null;
  const sideOf = (file, tag, side) => { const f = plan.files[path.resolve(file)]; if (!f) return null; const ids = new Set((plan.statements ?? []).filter((t) => t.startsWith(`${tag}:`)).map((t) => t.slice(tag.length + 1))); return beginRecord({ unit, file, side, leanHead, seed, tag, statements: (f.reach ?? []).filter((r) => ids.has(`s${r.id}`)), branches: f.table ?? [], changed: plan.changedLines?.[side] ?? null }); };
  const p = sideOf(parent, 'P', 'parent'), c = sideOf(candidate, 'C', 'candidate');
  return p && c ? { parent: p, candidate: c } : null;
}
// Search only changes to arguments, using scalar values the ordinary draws supplied at
// the same path. Rendered handles and other tagged values are opaque.
function* drawnEdits(value, donor, at = []) {
  if (value === donor) return;
  const scalar = v => v === null || typeof v === 'boolean' || typeof v === 'string' || Number.isFinite(v);
  if (scalar(value) && scalar(donor)) {
    yield { at, op: 'set', value: donor };
    return;
  }
  if (!value || !donor || typeof value !== 'object' || typeof donor !== 'object' ||
      Array.isArray(value) !== Array.isArray(donor) ||
      Object.keys(value).some(k => k.startsWith('$')) || Object.keys(donor).some(k => k.startsWith('$'))) return;
  for (const k of Object.keys(value)) {
    if (Object.hasOwn(donor, k)) yield* drawnEdits(value[k], donor[k], [...at, Array.isArray(value) ? Number(k) : k]);
  }
}

export function completingAim(records, floor, isDraw, changes, statementId = null) {
  if (!records || (!statementId && floor < 2)) return null;
  const sides = [records.parent, records.candidate].filter(Boolean);
  let ordinary = sides[0].inputs.filter(e => isDraw(e.i) && Array.isArray(e.args));
  if (statementId) {
    ordinary = ordinary.filter(e => e.admitted === 'yes' && !e.asked && !e.via && !e.receiver &&
      (e.family === 'edge' || e.family === 'seeded'));
  }
  const targets = [];
  for (const side of sides) {
    for (const statement of side.statements) {
      const seeds = side.inputs.filter(e => e.completed?.includes(statement.id));
      if (statementId) {
        if (statement.id !== statementId || !ordinary.length) continue;
        // Unlike a request for more agreeing inputs, a survivor can have no
        // completing draw yet. Start with completing arguments when available.
        const ranked = [...ordinary].sort((a, b) => Number(!!b.completed?.includes(statementId)) - Number(!!a.completed?.includes(statementId)));
        const distinct = new Map();
        for (const seed of ranked) {
          const key = JSON.stringify(seed.args);
          if (!distinct.has(key)) distinct.set(key, seed);
        }
        targets.push({id:statementId, seeds:[...distinct.values()], count:0, arguments:new Set()});
      } else if (seeds.length && seeds.length < floor) targets.push({ id: statement.id, seeds, count: seeds.length, arguments: new Set(seeds.map(e => JSON.stringify(e.args))) });
    }
  }
  if (!targets.length) return null;
  const donors = [...new Map(ordinary.map(e => [JSON.stringify(e.args), e.args])).values()];
  async function* recipes(target) {
    for (const seed of target.seeds) {
      if (!ordinary.some(d => d.i === seed.i)) continue;
      // Take the ordinary search generator's typed argument values as well as
      // values from another draw. The mount checks the complete edited type.
      const options = await changes({ from: seed.i, changes: [] });
      for (const edit of options ?? []) {
        if (edit.op === 'set' && Number.isInteger(edit.at?.[0]) && !edit.also?.length &&
            (edit.value === null || ['string', 'boolean'].includes(typeof edit.value) || Number.isFinite(edit.value)) &&
            edit.at.reduce((v, key) => v?.[key], seed.args) !== edit.value)
          yield { from: seed.i, changes: [edit], aim: target.id };
      }
      for (const donor of donors) for (const edit of drawnEdits(seed.args, donor))
        yield { from: seed.i, changes: [edit], aim: target.id };
    }
  }
  const seen = new Set();
  for (const t of targets) t.recipes = recipes(t);
  return {
    async next(over) {
      for (const t of targets.sort((a,b) => a.count - b.count)) {
        if (t.count >= floor) continue;
        for (;;) {
          if (over()) return null;
          const { value: recipe, done } = await t.recipes.next();
          if (done) break;
          const { at, value } = recipe.changes[0];
          const key = JSON.stringify([recipe.from, at, value]);
          if (!seen.has(key)) { seen.add(key); return recipe; }
        }
      }
      return null;
    },
    credit(args, hits) {
      const key = JSON.stringify(args);
      const completed = targets.filter(t => hits.has(t.id));
      const pending = completed.filter(t => t.count < floor);
      // A different search start can produce the same argument again. It may
      // expose a difference, but it adds no agreement for that statement.
      if (!pending.length || pending.some(t => t.arguments.has(key))) return false;
      for (const t of completed) {
        t.arguments.add(key);
        t.count++;
      }
      return true;
    }
  };
}

// one drawn input on both sides: each side's entry from its own observation and hits; `differs`: the two observations differ
export function recordDraw(recs, { input, family = null, sides, oP, oC, differs }) {
  if (!recs) return;
  for (const [name, o] of [['parent', oP], ['candidate', oC]]) {
    const side = sides?.[name]; if (!side) continue;
    noteTargetObservation(recs[name], side.env, o, false);
    addInput(recs[name], inputEntry(recs[name], { i: input, family, args: side.drawn ?? null, admitted: 'yes', observation: o, hits: side.env?.siteState?.hits ?? null, asked: !!(o?.trace?.length), differs: !!differs }));
  }
}
// the comparison: per side its statement table (an input separates when the two observations differed on it), the
// statements the search reached that no draw completed counted as the search's, the gaps named; `unreached`: the
// search's unreached tags after it ran (every other target it reached), `exit`: w9bd's bound.unreached.exit
export function compareRecords(recs, { searched = null, unreached = null, exit = null, reach = null } = {}) {
  if (!recs) return null;
  const extra = new Map();
  const left = new Set((unreached ?? []).filter((u) => u && u.statement !== undefined).map((u) => `${u.side}:${u.line}`)); // the search's unreached statements (run.mjs searchSummary.unreached, search.mjs describe)
  if (searched) for (const r of [recs.parent, recs.candidate]) for (const s of r.statements) if (!left.has(`${r.side}:${s.line}`) && !r.inputs.some((e) => e.completed?.includes(s.id))) extra.set(s.id, ['search']);
  const tables = {}; let gaps = [];
  for (const name of ['parent', 'candidate']) {
    const r = recs[name]; tables[name] = statementTable(r, { separates: (e) => !!e.differs, extra });
    const sm = summaryOf(r, tables[name], { exit });
    gaps = [...gaps, ...sm.gaps];
  }
  const all = [...tables.parent, ...tables.candidate].map((s) => ({ side: s.side, line: s.line, endLine: s.endLine, text: s.text, ...(s.inner ? { inner: s.inner.map((x) => x.line), innerRan: s.innerRan } : {}), inputs: s.inputs.length, separating: s.separating.length, ...(s.inputs.includes('search') ? { search: true } : {}), status: s.status }));
  if (!broken('reach-target-record') && (reach?.reached < reach?.targets || all.some(s => s.status === 'unreached' || s.status === 'built'))) {
    const ordered = [...tables.parent, ...tables.candidate];
    for (let i = 0; i < Math.min(TARGET_LIMIT, ordered.length); i++) {
      const st = ordered[i], record = recs[st.side];
      const detail = targetFacts(record, st, guardOf);
      if (detail) all[i].target = detail;
    }
  }
  const p = recs.parent, drawn = p.inputs.filter(e => e.family !== 'aimed draw').length, differing = p.inputs.filter((e) => e.differs).length;
  return { schema: SCHEMA, statements: all, gaps: gaps.slice(0, GAPS), ...(gaps.length > GAPS ? { moreGaps: gaps.length - GAPS } : {}), inputs: { drawn, differing } };
}
// the reason a run with no difference gives, read from the comparison: each changed statement's status in lean's own
// words (the records agree on the inputs that complete it, or no input completes it and why); null without a record
export function agreementReason(summary) {
  if (!summary?.statements?.length || !gapsOn()) return null;
  const parts = [];
  for (const s of summary.statements.slice(0, 4)) {
    if (s.status === 'agree') parts.push(`the records agree on the ${s.inputs} input(s) that complete line ${s.line} (${s.side})`);
    else if (s.status === 'unreached' || s.status === 'built') { const at = s.status === 'built' ? (typeof s.inner?.[0] === 'object' ? s.inner[0].line : s.inner?.[0]) : s.line; const g = summary.gaps.find((x) => x.side === s.side && x.line === at); parts.push(g ? `${g.reason} (${s.side})` : `no input completes line ${s.line} (${s.side})`); }
  }
  if (summary.statements.length > 4) parts.push(`${summary.statements.length - 4} more changed statement(s) in the certificate`);
  return parts.length ? parts.join('; ') : null;
}
