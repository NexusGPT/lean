// The judgement of one recorded witness by its replay (design/witness-replay.md), shared by the single-witness entry
// (exec/replay-witness.mjs) and the list entry (exec/replay-batch.mjs). `once(vary, field, recipeData)` runs the witness's drawn
// input on both versions through lane B (opts.replay) and returns lane B's result. The answer is one of three words:
// repeats, does not repeat, cannot be replayed, with its reason; never a guess.
import { broken } from '../break.mjs';
const text = (v) => JSON.stringify(v);
export const RESULTS = { repeats: 0, 'does not repeat': 1, 'cannot be replayed': 3 };
export async function judgeWitness({ unit, w, once }) {
  const out = (result, why, extra = {}) => ({ result, why, ...extra });
  if (!w || typeof w !== 'object') return out('cannot be replayed', 'no witness');
  // a search's or the world's witness is replayed from its recipe kept as data (recipeData: the change objects and the
  // world's answers); one kept only as text, or a program run, is not
  const isProgram = typeof w.input === 'string' && /^program \d+$/.test(w.input);
  // (lane m-hard-ask-own-names) a witness with no input (a row that is no witness, a record without one) is answered, never
  // thrown at: text(undefined) is no string. LEAN_BREAK=replay-no-input: read on, as before
  if (w.input === undefined && !broken('replay-no-input')) return out('cannot be replayed', 'the witness holds no input');
  const rd = Number.isInteger(w.input) ? null : isProgram ? (Array.isArray(w.programData) ? { program: w.programData } : null) : (w.recipeData && w.recipeData.recipe ? { recipe: w.recipeData.recipe, world: w.recipeData.world ?? null } : null);
  if (!Number.isInteger(w.input) && !rd) return out('cannot be replayed', w.recipeData?.omitted ? `the witness's recipe was not kept as data: ${w.recipeData.omitted}` : isProgram ? `the program witness keeps its program only as steps of rendered arguments (no programData)` : `the witness's input is not a drawn one (${text(w.input).slice(0, 160)}): its changes are kept only as text in its record (no recipeData)`);
  // the recorded difference: both full results, or (a row keeps only the difference) its where: the field, the path at it
  // and each side's value there, as lane B's firstDifference wrote them
  const full = !!(w.parent && w.candidate), wh = w.where && typeof w.where.field === 'string' && 'parent' in w.where && 'candidate' in w.where ? w.where : null;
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
  if (text(x.parent) === text(x.candidate)) return out('does not repeat', 'the recorded input gives the two versions equal results');
  if (!full && diffOf(x.atField) !== diffOf(wh)) return out('does not repeat', `the recorded input gives another difference at ${wh.field} than the witness's`);
  if (full && (text(x.parent) !== text(w.parent) || text(x.candidate) !== text(w.candidate))) return out('does not repeat', `the recorded input gives other results than the witness (${text(x.parent) !== text(w.parent) ? 'parent' : ''}${text(x.parent) !== text(w.parent) && text(x.candidate) !== text(w.candidate) ? ' and ' : ''}${text(x.candidate) !== text(w.candidate) ? 'candidate' : ''})`);
  const v = (await once(true, field, rd))?.replay;
  if (!v || v.harness) return out('cannot be replayed', `the replay with the clock and the random source moved stopped: ${v?.harness ?? 'no result'}`);
  if (text(v.parent) === text(v.candidate)) return out('does not repeat', 'with the clock and the random source moved, the two versions give equal results: the difference follows the clock or the random source');
  if (!full && diffOf(v.atField) !== diffOf(wh)) return out('does not repeat', 'with the clock and the random source moved, the two versions differ in another way at the recorded field: the difference follows the clock or the random source');
  if (full && sameWay(v) !== sameWay(x)) return out('does not repeat', 'with the clock and the random source moved, the two versions differ in another way: the difference follows the clock or the random source', { fields: (x.differences ?? []).map((d) => d.field), movedFields: (v.differences ?? []).map((d) => d.field) });
  return out('repeats', !full ? 'the recorded input gives the recorded difference (where), and with the clock and the random source moved it gives it again' : 'the recorded input gives both recorded results, and with the clock and the random source moved the two results differ in the same fields with the same values', { fields: (x.differences ?? []).map((d) => d.field), judged: full ? 'both results' : 'where' });
}
// a row or a witness as the entries take it: the witness, and the seed, n and ms of the run that made it
export function witnessOf(doc) {
  const w = doc && doc.witness && typeof doc.witness === 'object' ? doc.witness : doc;
  const bound = doc?.bound ?? doc?.certificate?.lanes?.B?.bound ?? {};
  return { w, seed: w?.record?.seed ?? bound.seed ?? 1, n: bound.n ?? 100, ms: bound.ms ?? 2000 };
}
