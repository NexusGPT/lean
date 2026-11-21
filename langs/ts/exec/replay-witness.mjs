#!/usr/bin/env node
// Replay of ONE recorded witness input on both versions (design/witness-replay.md): does a shown difference repeat?
//
//   node exec/replay-witness.mjs --parent p.ts --candidate c.ts --unit <name> --witness <json> [--seed s] [--n n] [--ms ms]
//                                [--no-project | --project <tsconfig>] [--unit-seconds s]
//
// --witness: a row (its `witness`, its lane B bound for seed, n and ms) or a witness itself. The input is mounted again
// by lane B (exec/run.mjs runPair with opts.replay: the same plan, environments, draw and world as its draws and its
// witness control), once, no search, twice in all: as recorded, then with the clock's and Math.random's streams moved.
// Prints one JSON line: result `repeats` (the recorded input drawn again gives both recorded results, and with the clock
// and the random source moved the two results still differ in the same fields with the same values), `does not repeat`
// (the replay's two results are equal, or differ in another way, or differ only as the clock or the random source make
// them), or `cannot be replayed` (with the reason: an input that is not a drawn one, a draw that does not give the recorded
// arguments, a stop of the harness). It never guesses. Exit 0 repeats, 1 does not repeat, 3 cannot be replayed, 2 error.
import fs from 'node:fs';
import path from 'node:path';
import { runPair } from './run.mjs';
import { MODULE_UNIT } from '../common.mjs';

const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const parent = opt('--parent'), candidate = opt('--candidate'), unit = opt('--unit');
const project = a.includes('--no-project') ? false : opt('--project', true);
const doc = JSON.parse(fs.readFileSync(opt('--witness'), 'utf8'));
const w = doc.witness && typeof doc.witness === 'object' ? doc.witness : doc;
const bound = doc.bound ?? doc.certificate?.lanes?.B?.bound ?? {};
const seed = Number(opt('--seed', w.record?.seed ?? bound.seed ?? 1)), n = Number(opt('--n', bound.n ?? 100)), ms = Number(opt('--ms', bound.ms ?? 2000));
const unitSeconds = opt('--unit-seconds', undefined);
const text = (v) => JSON.stringify(v);
const ticks = () => { try { const f = fs.readFileSync('/proc/self/stat', 'utf8').split(') ')[1].split(' '); return (Number(f[13]) + Number(f[14]) + Number(f[11]) + Number(f[12])) / 100; } catch { return null; } }; // own and waited-for children's CPU seconds (Linux)
const t0 = ticks(), w0 = Date.now();
const done = (result, why, extra = {}) => {
  const t1 = ticks();
  console.log(JSON.stringify({ unit, input: w.input ?? null, result, why, seed, n, ...extra, cpuSeconds: t0 === null || t1 === null ? null : Math.round((t1 - t0) * 100) / 100, wallSeconds: Math.round((Date.now() - w0) / 10) / 100 }));
  process.exit(result === 'repeats' ? 0 : result === 'does not repeat' ? 1 : 3);
};
if (!parent || !candidate || !unit) { console.log(JSON.stringify({ error: '--parent, --candidate and --unit are required' })); process.exit(2); }
if (unit === MODULE_UNIT) done('cannot be replayed', 'a module unit: its evaluation is run by another path of lane B (run.mjs runModuleUnit), which this replay does not enter');
if (!Number.isInteger(w.input)) done('cannot be replayed', `the witness's input is not a drawn one (${text(w.input).slice(0, 160)}): a search's or the world's changes are kept only as text in its record, and a program run is not a call`);
// the recorded difference: both full results, or (a row keeps only the difference) its where: the field, the path at it
// and each side's value there, as lane B's firstDifference wrote them
const full = !!(w.parent && w.candidate), wh = w.where && typeof w.where.field === 'string' && 'parent' in w.where && 'candidate' in w.where ? w.where : null;
if (!full && !wh) done('cannot be replayed', 'the witness holds no recorded result of each side and no recorded difference (where)');
const diffOf = (d) => (d ? text({ field: d.field, at: d.at ?? '', parent: d.parent, candidate: d.candidate }) : null);
// the way two results differ: each differing field (fieldDifferences) with each side's value at it
const sameWay = (r) => text((r.differences ?? []).map((d) => ({ field: d.field, parent: r.parent?.[d.field] ?? null, candidate: r.candidate?.[d.field] ?? null })));
try {
  const once = async (vary) => runPair({ parent: path.resolve(parent), candidate: path.resolve(candidate), unit, seed, n, ms, project, ...(unitSeconds ? { unitSeconds } : {}), replay: { input: w.input, vary, ...(full ? {} : { field: wh.field }) } });
  const r = await once(false);
  if (r?.verdict !== 'REPLAY') done('cannot be replayed', `lane B did not reach the replay: ${r?.verdict ?? 'no result'}${r?.reason ? ': ' + String(r.reason).slice(0, 200) : ''}`);
  const x = r.replay;
  if (x.harness) done('cannot be replayed', `the replay stopped in the harness: ${x.harness}`);
  if (text(x.args) !== text(w.args)) done('cannot be replayed', 'the input drawn again is not the recorded one (other arguments): the run that made the witness drew under another plan (n, observed calls or lean head)', { args: x.args });
  if (text(x.parent) === text(x.candidate)) done('does not repeat', 'the recorded input gives the two versions equal results');
  if (!full && diffOf(x.atField) !== diffOf(wh)) done('does not repeat', `the recorded input gives another difference at ${wh.field} than the witness's`);
  if (full && (text(x.parent) !== text(w.parent) || text(x.candidate) !== text(w.candidate))) done('does not repeat', `the recorded input gives other results than the witness (${text(x.parent) !== text(w.parent) ? 'parent' : ''}${text(x.parent) !== text(w.parent) && text(x.candidate) !== text(w.candidate) ? ' and ' : ''}${text(x.candidate) !== text(w.candidate) ? 'candidate' : ''})`);
  const v = (await once(true))?.replay;
  if (!v || v.harness) done('cannot be replayed', `the replay with the clock and the random source moved stopped: ${v?.harness ?? 'no result'}`);
  if (text(v.parent) === text(v.candidate)) done('does not repeat', 'with the clock and the random source moved, the two versions give equal results: the difference follows the clock or the random source');
  if (!full && diffOf(v.atField) !== diffOf(wh)) done('does not repeat', 'with the clock and the random source moved, the two versions differ in another way at the recorded field: the difference follows the clock or the random source');
  if (full && sameWay(v) !== sameWay(x)) done('does not repeat', 'with the clock and the random source moved, the two versions differ in another way: the difference follows the clock or the random source', { fields: (x.differences ?? []).map((d) => d.field), movedFields: (v.differences ?? []).map((d) => d.field) });
  done('repeats', !full ? 'the recorded input gives the recorded difference (where), and with the clock and the random source moved it gives it again' : 'the recorded input gives both recorded results, and with the clock and the random source moved the two results differ in the same fields with the same values', { fields: (x.differences ?? []).map((d) => d.field), judged: full ? 'both results' : 'where' });
} catch (e) { console.log(JSON.stringify({ unit, error: String(e?.stack ?? e).slice(0, 400) })); process.exit(2); }
