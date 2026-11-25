// The judgement of one recorded witness by its replay (design/witness-replay.md), shared by the single-witness entry
// (exec/replay-witness.mjs) and the list entry (exec/replay-batch.mjs). `once(vary, field, recipeData)` runs the witness's drawn
// input on both versions through lane B (opts.replay) and returns lane B's result. The answer is one of three words:
// repeats, does not repeat, cannot be replayed, with its reason; never a guess.
import { broken } from '../break.mjs';
import {conflictingWorld} from './world-choices.mjs';
import {restoredRecipe} from './replay-recipe.mjs';
const text = (v) => JSON.stringify(v);
export const RESULTS = { repeats: 0, 'does not repeat': 1, 'cannot be replayed': 3 };
// (design/witness-replay.md, "A difference that holds at one place") Every place (a path of keys into the two results) at
// which two rendered results differ: a leaf, a key one side lacks, or two values of another kind, with each side's value
// there as text. Two records with the same keys in another order differ at no place.
const leaf = (v) => (v === undefined ? '(absent)' : text(v) ?? '(no text)');
const placesOf = (p, c, at, got, depth) => {
  if (leaf(p) === leaf(c)) return got;
  const rec = (v) => v !== null && typeof v === 'object';
  if (depth < 64 && rec(p) && rec(c) && Array.isArray(p) === Array.isArray(c)) { for (const k of new Set([...Object.keys(p), ...Object.keys(c)])) placesOf(p[k], c[k], `${at}/${k}`, got, depth + 1); return got; }
  got.set(at, [leaf(p), leaf(c)]);
  return got;
};
// The places where two replays of one input (the second with the clock and the random source moved) differ with the
// same pair of values (stable: each with its path and each side's value as text, at most 300 characters), and the
// other places where either replay differs (moved): those follow the clock or the random source.
export function stablePlaces(x, v) {
  const dx = placesOf(x?.parent, x?.candidate, '', new Map(), 0), dv = placesOf(v?.parent, v?.candidate, '', new Map(), 0);
  const stable = [...dx].filter(([at, [p, c]]) => { const o = dv.get(at); return !!o && o[0] === p && o[1] === c; }).map(([at, [p, c]]) => ({ path: at, parent: p.slice(0, 300), candidate: c.slice(0, 300) }));
  const held = new Set(stable.map((s) => s.path));
  return { stable, moved: [...new Set([...dx.keys(), ...dv.keys()])].filter((at) => !held.has(at)) };
}
// The diagnostic reads only rendered witness observations. The comparison runs
// first and keeps its own outcome, including the stable-place exception.
async function nonrepeatDetail({ unit, w, full, wh, ordinary, varied, movedAttempted, failed, input }) {
  const { witnessSides, SIDE_LIMIT } = await import('./run.mjs');
  const label = s => s.length <= SIDE_LIMIT ? s : s.slice(0, SIDE_LIMIT - 1) + '…';
  const absent = { $absent: true };
  const pointerKey = key => key.replaceAll('~', '~0').replaceAll('/', '~1');
  function firstDifference(left, right) {
    const pending = [{ a: left, b: right, at: '' }];
    const missing = Symbol('absent property');
    while (pending.length) {
      const { a, b, at } = pending.pop();
      if (Object.is(a, b)) continue;
      if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' ||
          Array.isArray(a) !== Array.isArray(b)) return at;
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
      for (let i = keys.length - 1; i >= 0; i--) {
        const key = keys[i];
        pending.push({ a: Object.hasOwn(a, key) ? a[key] : missing, b: Object.hasOwn(b, key) ? b[key] : missing,
          at: label(at + '/' + pointerKey(key)) });
      }
    }
    return null;
  }
  const present = (obj, key) => obj != null && Object.hasOwn(obj, key) && obj[key] !== undefined ? obj[key] : absent;
  function view(pair, side, difference) {
    if (full) return present(pair, side);
    if (typeof difference?.field === 'string') return { field: difference.field, at: difference.at ?? '', value: present(difference, side) };
    return { field: wh.field, at: '', value: present(pair[side], wh.field) };
  }
  function sideEvidence(pair, side) {
    const original = view(w, side, wh), observed = view(pair, side, pair.atField);
    const bounded = witnessSides(original, observed);
    return { witness: bounded.parent, replay: bounded.candidate, at: label(bounded.at),
      firstDifference: firstDifference(original, observed) };
  }
  const pairEvidence = pair => ({ parent: sideEvidence(pair, 'parent'), candidate: sideEvidence(pair, 'candidate') });
  const route = { unit: label(typeof unit === 'string' ? unit : ''), input, entry: unit === '(module)' ? 'module-load' : input === 'program' ? 'program-steps' : 'mounted-call',
    priorUnits: 'not-requested', movedAttempted };
  const through = w.through?.[0]?.path;
  if (Array.isArray(through) && through.length && through.every(name => typeof name === 'string')) {
    route.searchThrough = label(through.join(' -> '));
    route.searchThroughCount = w.through.length;
  }
  return { version: 1, failed, comparison: full ? 'full' : 'field', ...(full ? {} : { field: label(wh.field) }),
    route, ordinary: pairEvidence(ordinary), ...(varied && !varied.harness && Object.hasOwn(varied, 'parent') && Object.hasOwn(varied, 'candidate') ? { moved: pairEvidence(varied) } : {}) };
}

// Only the fake's own recorded fault qualifies. A program can throw an Error with the same text.
function earlierFault(x, w, full, wh) {
  const p = x.parent, c = x.candidate, message = p?.outcome?.threw?.message;
  if (typeof message !== 'string' || !message.startsWith('fault: ') || c?.outcome?.threw?.message !== message) return null;
  const at = message.slice('fault: '.length);
  const faulted = side => Array.isArray(side.trace) && side.trace.some(e => e.op === 'fault' && e.path === at);
  const returned = side => side && Object.hasOwn(side, 'returned');
  const past = full ? returned(w.parent.outcome) && returned(w.candidate.outcome)
    : wh?.field === 'outcome' && returned(wh.parent) && returned(wh.candidate);
  return past && faulted(p) && faulted(c) ? message : null;
}

export const HISTORY_CPU_CAP = 240;
export const historySeconds = (itemSeconds, earlierDraws) => Math.min(HISTORY_CPU_CAP, itemSeconds * (earlierDraws + 1));
export function stoppedHistory(original, why) {
  const reason = String(why ?? 'the history did not finish').slice(0,240);
  return {...original, result:'does not repeat', why:original.why + '; ' + reason,
    historyReplay:{...original.historyReplay,status:'stopped',attempted:true,reason}};
}
async function replayHistory({ unit, w, once, plan, fault, direct, original, checkpoint }) {
  const { witnessSides } = await import('./run.mjs');
  const pair = x => {
    const project = side => side.outcome;
    let p = project(x.parent), c = project(x.candidate);
    if (text(p) === text(c) && text(x.parent) !== text(x.candidate)) {
      const at = x.atField ?? x.differences?.[0];
      if (at) { p = at.parent ?? x.parent[at.field]; c = at.candidate ?? x.candidate[at.field]; }
    }
    const bounded = witnessSides(p, c);
    return { parent: bounded.parent, candidate: bounded.candidate };
  };
  const numbered = Number.isSafeInteger(w.input);
  const history = { version: 2, status: 'missing', attempted:false, earlierDraws: numbered && w.input >= 0 ? w.input : null,
    fault: fault.slice(0, 120), direct: pair(direct) };
  const missing = !numbered ? 'the search recipe does not retain its intervening inputs and fault state'
    : !plan || !Number.isSafeInteger(plan.seed) || !Number.isSafeInteger(plan.n) || plan.n <= w.input || w.input < 1 ||
      w.quiet || w.record?.quiet ? 'the original numbered draw prefix, seed and count are not all available' : null;
  if (missing) return { ...original, why: original.why + '; ' + missing, historyReplay: { ...history, reason: missing } };
  history.attempted = true;
  const pending = {...original,historyReplay:{...history,status:'stopped',reason:'the history did not return a final item line'}};
  if (checkpoint) await checkpoint(pending);
  let stopped;
  const withPrefix = async (vary, field) => {
    const r = await once(vary, field, { history: true });
    const x = r?.replay;
    if (r?.verdict !== 'REPLAY' || x?.harness || x?.historyDraws !== w.input || !x.parent || !x.candidate) {
      stopped = String(x?.harness ?? r?.reason ?? 'the earlier draws did not reach the recorded input');
      return { verdict: 'REPLAY', replay: { harness: stopped } };
    }
    history[vary ? 'moved' : 'after'] = pair(x);
    return r;
  };
  let judged;
  try { judged = await judgeWitness({ unit, w, once: withPrefix, allowHistory: false }); }
  catch (error) { stopped = error?.message ?? String(error); }
  if (stopped || judged.result === 'cannot be replayed') return stoppedHistory({...original,historyReplay:history},stopped ?? judged.why);
  const reason = `replayed after its ${w.input} earlier draws`;
  // An old witness can establish its world by its numbered prefix. If it supplied a map,
  // the direct run must also have stayed inside that map before an equal result can retire it.
  const historyProof = !w.worldChoices || original.worldProof?.proof === 'mounted';
  return { ...judged, ...(historyProof && judged.nonrepeat?.failed === 'ordinary-equal' ?
    {worldProof:{proof:'history',unmatched:original.worldProof?.unmatched ?? {parent:0,candidate:0}}} : {}),
    why: reason + ': ' + judged.why, historyReplay: { ...history, status: 'compared', reason } };
}

export async function judgeWitness({ unit, w, once, historyPlan, checkpoint, allowHistory = true }) {
  const out = (result, why, extra = {}) => ({ result, why, ...extra });
  if (!w || typeof w !== 'object') return out('cannot be replayed', 'no witness');
  // a search's or the world's witness is replayed from its recipe kept as data (recipeData: the change objects and the
  // world's answers); one kept only as text, or a program run, is not
  const conflict = conflictingWorld(w);
  if (conflict) return {result:'does not repeat',...conflict};
  const isProgram = typeof w.input === 'string' && /^program \d+$/.test(w.input);
  // (lane m-hard-ask-own-names) a witness with no input (a row that is no witness, a record without one) is answered, never
  // thrown at: text(undefined) is no string. LEAN_BREAK=replay-no-input: read on, as before
  if (w.input === undefined && !broken('replay-no-input')) return out('cannot be replayed', 'the witness holds no input');
  let rd = Number.isInteger(w.input) ? null : isProgram ? (Array.isArray(w.programData) ? { program: w.programData } : null) : restoredRecipe(w.recipeData);
  if (!Number.isInteger(w.input) && !rd) return out('cannot be replayed', w.recipeData?.omitted ? `the witness's recipe was not kept as data: ${w.recipeData.omitted}` : isProgram ? `the program witness keeps its program only as steps of rendered arguments (no programData)` : `the witness's input is not a drawn one (${text(w.input).slice(0, 160)}): its changes are kept only as text in its record (no recipeData)`);
  if (w.worldChoices && !broken('witness-world-choices')) {
    if (!w.worldChoices.omitted) {
      const {mountedChoices} = await import('./world-choices.mjs');
      if (!mountedChoices(w.worldChoices)) return out('cannot be replayed','the witness has an invalid or oversized effective choice record');
      rd = {...rd,worldChoices:w.worldChoices};
    }
  }
  // the recorded difference: both full results, or (a row keeps only the difference) its where: the field, the path at it
  // and each side's value there, as lane B's firstDifference wrote them
  const keyOrder=w.where?.field==='key order' && !broken('witness-key-order');
  if (keyOrder) rd={...rd,orderAt:w.where.at};
  const full = !keyOrder && !!(w.parent && w.candidate), wh = w.where && typeof w.where.field === 'string' && 'parent' in w.where && 'candidate' in w.where ? w.where : null;
  if (!full && !wh) return out('cannot be replayed', 'the witness holds no recorded result of each side and no recorded difference (where)');
  const diffOf = (d) => (d ? text({ field: d.field, at: d.at ?? '', parent: d.parent, candidate: d.candidate }) : null);
  // the way two results differ: every field of the two results whose values differ, with each side's value at it (all of
  // them: fieldDifferences keeps one a line, and a second field the same line makes differ must move with it too)
  const sameWay = (r) => { const p = r.parent ?? {}, c = r.candidate ?? {}; return text([...new Set([...Object.keys(p), ...Object.keys(c)])].sort().filter((k) => text(p[k]) !== text(c[k])).map((k) => ({ field: k, parent: p[k] ?? null, candidate: c[k] ?? null }))); };
  const field = full ? null : wh.field;
  const r = await once(false, field, rd);
  if (r?.verdict !== 'REPLAY') return out('cannot be replayed', `lane B did not reach the replay: ${r?.verdict ?? 'no result'}${r?.reason ? ': ' + String(r.reason).slice(0, 200) : ''}`);
  const x = r.replay;
  if (x.harness) return out('cannot be replayed', `the replay stopped in the harness: ${x.harness}`);
  if (text(x.args) !== text(w.args)) return out('cannot be replayed', 'the input drawn again is not the recorded one (other arguments): the run that made the witness drew under another plan (n, observed calls or lean head)', { args: x.args });
  let varied, movedAttempted = false;
  const rejected = async (judgment, failed) => {
    if (broken('replay-nonrepeat-detail')) return judgment;
    const input = isProgram ? 'program' : Number.isInteger(w.input) ? 'draw' : 'recipe';
    const nonrepeat = await nonrepeatDetail({ unit, w, full, wh, ordinary: x, varied, movedAttempted, failed, input });
    return { ...judgment, nonrepeat };
  };
  if (text(x.parent) === text(x.candidate)) {
    const original = await rejected(out('does not repeat', 'the recorded input gives the two versions equal results'), 'ordinary-equal');
    const fault = allowHistory && w.input !== 0 && !broken('replay-draw-history') && earlierFault(x, w, full, wh);
    if (rd?.worldChoices && x.unmatched?.parent === 0 && x.unmatched?.candidate === 0) {
      original.worldProof = {proof:'mounted',unmatched:x.unmatched};
    }
    return fault ? replayHistory({ unit, w, once, plan: historyPlan, fault, direct: x, original, checkpoint }) : original;
  }
  // the record not given again (both full results, or a row's difference at its field): its old answer, word for word
  const notAgain = (() => {
    if (!full && diffOf(x.atField) !== diffOf(wh)) return out('does not repeat', `the recorded input gives another difference at ${wh.field} than the witness's`);
    if (full && (text(x.parent) !== text(w.parent) || text(x.candidate) !== text(w.candidate))) return out('does not repeat', `the recorded input gives other results than the witness (${text(x.parent) !== text(w.parent) ? 'parent' : ''}${text(x.parent) !== text(w.parent) && text(x.candidate) !== text(w.candidate) ? ' and ' : ''}${text(x.candidate) !== text(w.candidate) ? 'candidate' : ''})`);
    return null;
  })();
  // (design/witness-replay.md, "A difference that holds at one place") LEAN_BREAK=replay-stable-paths: a record not
  // given again stops here, and the moved run is judged whole, never by its places, as before
  const places = !keyOrder && !broken('replay-stable-paths');
  if (notAgain && !places) return rejected(notAgain, full ? 'full-result-mismatch' : 'field-mismatch');
  movedAttempted = true;
  const v = (await once(true, field, rd))?.replay;
  varied = v;
  if ((!v || v.harness) && notAgain) return rejected(notAgain, full ? 'full-result-mismatch' : 'field-mismatch');
  if (!v || v.harness) return out('cannot be replayed', `the replay with the clock and the random source moved stopped: ${v?.harness ?? 'no result'}`);
  // the whole judgement, as before: the record given again, and the moved run differs in the same fields with the same values
  const whole = text(v.parent) !== text(v.candidate) && (full ? sameWay(v) === sameWay(x) : diffOf(v.atField) === diffOf(wh));
  if (!notAgain && whole) return out('repeats', !full ? 'the recorded input gives the recorded difference (where), and with the clock and the random source moved it gives it again' : 'the recorded input gives both recorded results, and with the clock and the random source moved the two results differ in the same fields with the same values', { fields: (x.differences ?? []).map((d) => d.field), judged: full ? 'both results' : 'where' });
  // the places where the two fresh runs differ with the same pair of values: a difference of the change holds there
  // whatever the clock and the random source gave; the other places follow them. One such place: the difference repeats.
  // A record not given again: the fresh results are handed back (rerecorded), the caller shows those, never the record.
  const { stable, moved } = places ? stablePlaces(x, v) : { stable: [], moved: [] };
  if (stable.length) {
    const named = stable.slice(0, 3).map((s) => s.path).join(', ') + (stable.length > 3 ? ', ...' : '');
    const tail = moved.length ? `; ${moved.length} other place(s) follow the clock or the random source` : '';
    const why = notAgain
      ? `the recorded input does not give the recorded ${full ? 'results' : 'difference'} again; two fresh runs of it, the second with the clock and the random source moved, differ with the same values at ${stable.length} place(s) (${named})${tail}: the fresh difference is the witness, recorded again`
      : `the recorded input gives ${full ? 'both recorded results' : 'the recorded difference (where)'}, and with the clock and the random source moved the two results differ again with the same values at ${stable.length} place(s) (${named})${tail}`;
    return out('repeats', why, { fields: [...new Set(stable.map((s) => s.path.split('/')[1]).filter(Boolean))], judged: 'stable places', stablePlaces: stable.length, movedPlaces: moved.length, stable: stable.slice(0, 8), ...(notAgain ? { rerecorded: { parent: x.parent, candidate: x.candidate } } : {}) });
  }
  if (notAgain) return rejected(notAgain, full ? 'full-result-mismatch' : 'field-mismatch');
  if (text(v.parent) === text(v.candidate)) return rejected(out('does not repeat', 'with the clock and the random source moved, the two versions give equal results: the difference follows the clock or the random source'), 'moved-unstable');
  if (!full && diffOf(v.atField) !== diffOf(wh)) return rejected(out('does not repeat', 'with the clock and the random source moved, the two versions differ in another way at the recorded field: the difference follows the clock or the random source'), 'moved-unstable');
  if (full && sameWay(v) !== sameWay(x)) return rejected(out('does not repeat', 'with the clock and the random source moved, the two versions differ in another way: the difference follows the clock or the random source', { fields: (x.differences ?? []).map((d) => d.field), movedFields: (v.differences ?? []).map((d) => d.field) }), 'moved-unstable');
  return out('does not repeat', 'with the clock and the random source moved, the two versions differ in another way: the difference follows the clock or the random source');
}
// a row or a witness as the entries take it: the witness, and the seed, n and ms of the run that made it
export function witnessOf(doc, explicit = {}) {
  const w = doc && doc.witness && typeof doc.witness === 'object' ? doc.witness : doc;
  const bound = doc?.bound ?? doc?.certificate?.lanes?.B?.bound ?? {};
  const seeds = [explicit.seed, w?.record?.seed, bound.seed].filter(v => v != null).map(Number);
  const counts = [explicit.n, bound.n].filter(v => v != null).map(Number);
  const unique = xs => xs.length && xs.every(v => Number.isSafeInteger(v) && v === xs[0]);
  const historyPlan = unique(seeds) && unique(counts) ? { seed: seeds[0], n: counts[0] } : null;
  return { w, kept: keptWitnesses(doc), historyPlan, seed: w?.record?.seed ?? bound.seed ?? 1, n: bound.n ?? 100, ms: bound.ms ?? 2000 };
}
// Replay only. An ordinary equal observation retires that witness. Unavailable
// or unstable evidence never authorizes a new comparison or an agreement.
export function keptWitnesses(doc) {
  const main = doc?.witness ?? doc;
  const seen = new Set(), kept = [];
  for (const w of [main, ...(Array.isArray(doc?.witnesses) ? doc.witnesses : [])]) {
    if (!w) continue;
    const key = text([w.input, w.args, w.where?.field, w.where?.at ?? '', w.where?.parent, w.where?.candidate,
      w.recipeData, w.programData, w.quiet ?? w.record?.quiet]);
    if (!seen.has(key)) { seen.add(key); kept.push(w); }
  }
  return kept;
}

const ordinaryEqual = r => !conflictingWorld(r) && r.result === 'does not repeat' && r.nonrepeat?.failed === 'ordinary-equal' &&
  (!r.historyReplay || r.historyReplay.status === 'compared');
export const retiredWords = n => n === 1 ? '1 drawn input gave a difference that did not repeat'
  : `${n} drawn inputs gave differences that did not repeat`;

export function unavailableAlternative(saved, why) {
  const reason=String(why ?? 'the alternative gave no final item line').slice(0,240);
  return {...saved,why:saved.why+'; retained alternative unavailable: '+reason,retirement:{...saved.retirement,
    eligible:false,unavailable:{...saved.retirement.unavailable,result:'cannot be replayed',why:reason}}};
}

export async function judgeKept({unit, w, kept = [w], historyPlan, judge, checkpointAlternative}) {
  const first = await judge(w);
  if (broken('retire-ordinary-equal') || !ordinaryEqual(first)) return first;
  const {createHash} = await import('node:crypto');
  const {witnessSides} = await import('./run.mjs');
  const retired = [], inputs = new Set();
  let unresolved;
  const signature = keptSignature(createHash, unit, historyPlan, kept);
  const ledger=(eligible,extra={})=>({version:3,signature,count:inputs.size,retired:[...retired],eligible,...extra});
  for (let index = 0; index < kept.length; index++) {
    const evidence=kept[index], input=witnessSides(evidence.input,evidence.input).parent;
    const attempt={witness:index,input};
    let r=first;
    if(index) {
      const saved={...first,why:first.why+'; '+retiredWords(inputs.size),
        retirement:ledger(false,{unavailable:{...attempt,result:'cannot be replayed',why:'no final item line'}})};
      await checkpointAlternative?.(saved);
      try { r=await judge(evidence); }
      catch(error) { r={result:'cannot be replayed',why:String(error?.message ?? error)}; }
      if (conflictingWorld(r)) {
        unresolved ??= {...first,worldChoices:r.worldChoices,why:first.why+'; retained witness '+index+': '+r.why};
        continue;
      }
      if(r.result==='cannot be replayed') {
        unresolved ??= unavailableAlternative(saved,r.why);
        continue;
      }
    }
    const proof = r.worldProof;
    if (ordinaryEqual(r) && proof) {
      retired.push({...attempt,...proof,ordinary:r.nonrepeat.ordinary});
      inputs.add(text([evidence.input,evidence.quiet ?? evidence.record?.quiet]));
    } else if (r.result === 'repeats') {
      const why = retiredWords(inputs.size) + '; retained witness ' + index + ' repeats: ' + r.why;
      return {...r, why, retirement:ledger(false,{alternative:attempt})};
    } else unresolved ??= r;
  }
  const r = unresolved ?? first;
  const unavailable=r.retirement?.unavailable;
  return {...r, why:unavailable ? first.why+'; '+retiredWords(inputs.size)+'; retained alternative unavailable: '+unavailable.why : r.why+'; '+retiredWords(inputs.size),
    retirement:ledger(!unresolved,unavailable ? {unavailable} : {})};
}

export function keptSignature(createHash, unit, plan, kept) {
  const h = createHash('sha256');
  h.update(text([unit,plan?.seed ?? null,plan?.n ?? null]));
  for (const w of kept) h.update(text([w.input, w.args, w.where, w.parent, w.candidate, w.recipeData, w.programData, w.worldChoices, w.quiet ?? w.record?.quiet]));
  return h.digest('hex');
}
