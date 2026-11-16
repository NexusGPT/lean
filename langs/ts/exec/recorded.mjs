// Recorded calls (design/recorded-replay.md): the calls a run of the repository's own tests made of its units, in
// observed.mjs's capture form, read for one unit. Two sources give them: a file the checker hands over (the recorder in
// the repository's own runner: `--recorded <file>`, LEAN_RECORDED_CALLS) and lean's own observation (observed.mjs
// observeCalls). One call is
//   { unit, file?, args: [<capture>], this: <capture>|null, construct, outcome, test?, testFile?, seq?, receiver?, parent? }
// `unit` the name common.mjs gives it (`f`, `C.m`, `C.constructor`); `file` the module's path from the repository's root;
// `seq` its place in its test, over every recorded call of the run; `receiver` an id of the object it was called on (a
// construction names the object it made), so the calls one receiver took before this one are replayed on one object in
// their order; `parent` the seq of the recorded call it was made inside (none at the top). A captured object may carry
// `$id`, the same for one object over the calls of one test: revived once, so an argument and the receiver's state that
// hold one object hold it again (observed.mjs revive `ids`).
// Nothing here names a repository, a runner or a construct.
import fs from 'node:fs';
import path from 'node:path';
import { broken } from '../break.mjs';

export const RECORDED_SCHEMA = 'lean-recorded-calls/v1';
export const RECORDED_INDEX = 90000; // a recorded call's case index: past every draw's, below the receiver kinds' and the callers' strides (RECEIVER_DRAWS, CALLER_DRAWS)
const MAX_CALLS = 30, MAX_BEFORE = 40;

// the calls of a file in the capture form: one object `{ schema, unit?, file?, calls }` or a list of them; a field at the
// top is the default of each call. A file that does not parse names why
export function readRecorded(file) {
  let doc; try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { calls: [], error: `the recorded calls ${file} do not parse: ${String(e?.message ?? e).slice(0, 120)}` }; }
  return { calls: callsOfDoc(doc) };
}
export function callsOfDoc(doc) {
  const docs = Array.isArray(doc) ? doc : [doc], out = [];
  for (const d of docs) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.calls)) continue;
    for (const c of d.calls) if (c && typeof c === 'object' && Array.isArray(c.args)) out.push({ ...c, unit: c.unit ?? d.unit, file: c.file ?? d.file ?? null });
  }
  return out;
}
// the file a call names is the module under check when it is its path, or the tail of its path, from the repository's root
const norm = (p) => String(p).split(path.sep).join('/').replace(/^\.\//, '');
export function sameModule(callFile, names) {
  if (!callFile) return true;
  const f = norm(callFile);
  return names.filter(Boolean).map(norm).some((n) => n === f || n.endsWith(`/${f}`));
}
const memberOf = (unit) => { const at = String(unit).lastIndexOf('.'); return at < 0 ? null : String(unit).slice(at + 1); };
const classOf = (unit) => { const at = String(unit).lastIndexOf('.'); return at < 0 ? null : String(unit).slice(0, at); };
// the calls one receiver took before `c`, in their order: a call of the same test on the same receiver, earlier, made at
// the top (not inside another recorded call) and not one `c` was made inside. None when the call names no receiver or no
// seq (the capture form before this lane: the receiver's own fields at the call are its state, observed.mjs fillReceiver).
// LEAN_BREAK=recorded-sequence: none
export function sequenceOf(all, c) {
  if (broken('recorded-sequence') || c.receiver === undefined || c.receiver === null || !Number.isFinite(c.seq)) return [];
  const sameTest = (x) => (x.testFile ?? null) === (c.testFile ?? null) && (x.test ?? null) === (c.test ?? null) && (x.side ?? null) === (c.side ?? null); // ids and seqs count per test and per side's run
  const ancestors = new Set(); for (let p = c.parent, guard = 0; p !== undefined && p !== null && guard < 64; guard++) { ancestors.add(p); p = all.find((x) => x.seq === p && sameTest(x))?.parent; }
  return all.filter((x) => x !== c && sameTest(x) && x.receiver === c.receiver && Number.isFinite(x.seq) && x.seq < c.seq && (x.parent === undefined || x.parent === null) && !ancestors.has(x.seq)).sort((a, b) => a.seq - b.seq).slice(-MAX_BEFORE);
}
// the recorded calls of `unit` in the module `names` (its paths), each with the calls its receiver took before it
// (`before`), deduplicated by value, the top-level ones first, at most `max`. A member's calls are its class's; a
// construction is `C.constructor`
export function recordedOf(calls, { unit, names = [], max = MAX_CALLS }) {
  // a file of both sides' runs (`side`): one side's calls, the candidate's where it recorded any, so the values are the
  // ones the code under check met; a side's seqs and receiver ids are its own run's
  const sides = new Set(calls.filter((c) => c.unit === unit && sameModule(c.file, names)).map((c) => c.side ?? null));
  const side = sides.has('candidate') ? 'candidate' : sides.has(null) ? null : sides.has('parent') ? 'parent' : null;
  const own = calls.filter((c) => c.unit === unit && sameModule(c.file, names) && (c.side ?? null) === side);
  const seen = new Set(), out = [];
  const nested = (c) => c.nested === true || (c.parent !== undefined && c.parent !== null);
  for (const c of [...own.filter((c) => !nested(c)), ...own.filter(nested)]) {
    const before = sequenceOf(calls.filter((x) => sameModule(x.file, names)), c).map((x) => ({ unit: x.unit, member: memberOf(x.unit), args: x.args, construct: !!x.construct || memberOf(x.unit) === 'constructor', outcome: x.outcome ?? null }));
    const key = JSON.stringify([c.args, c.this ?? null, !!c.construct, before.map((b) => [b.unit, b.args])]);
    if (seen.has(key)) continue; seen.add(key);
    out.push({ unit: c.unit, cls: classOf(c.unit), member: memberOf(c.unit), args: c.args, this: c.this ?? null, construct: !!c.construct, outcome: c.outcome ?? null, test: c.test ?? null, testFile: c.testFile ?? c.file ?? null, before, from: c.from ?? 'recorded' });
    if (out.length >= max) break;
  }
  return out;
}
// the source of one run: the handed file's calls when there are any for the module, else none (lean's own observation is
// read by the caller, observed.mjs observeCalls, in the same form)
export function recordedSource(opts) {
  if (broken('recorded-calls')) return [];
  if (Array.isArray(opts?.recordedCalls)) return opts.recordedCalls;
  return [];
}
// check.mjs and pr.mjs: the file named by --recorded or LEAN_RECORDED_CALLS, read once in the parent (a sandboxed child may
// not read it), its calls handed on in the run's options
export function recordedOption(file = process.env.LEAN_RECORDED_CALLS) {
  if (!file || broken('recorded-calls')) return null;
  const r = readRecorded(file);
  return r.error ? { recordedCalls: [], recordedError: r.error } : { recordedCalls: r.calls };
}
