#!/usr/bin/env node
// Recorded calls replayed on the new-unit path (design/recorded-replay.md, lane r3-replay). Each fixture under
// fixtures/recorded-replay is cut from the shape of a real unit, and its calls file is hand-written in the capture form
// (observed.mjs capture; recorded.mjs reads it):
//   headers   a free function whose block past a blank line no draw reaches: the recorded bytes are a case that does
//             (the proposed test's statements: all 12 reached; red under LEAN_BREAK=recorded-replay)
//   through   an unexported helper reached through its exported caller's recorded call: the test goes through the caller,
//             the reach is the helper's own statements, no export edit (red under LEAN_BREAK=recorded-replay)
//   buffer    a method whose receiver's state is private (#): the recorded construction and its earlier calls, replayed in
//             their order on one object, give the state (red under LEAN_BREAK=recorded-sequence and recorded-replay)
//   entries   a method whose receiver's map is keyed by the object the earlier call handed in: one object per `$id`, and
//             the written test binds it once (red under LEAN_BREAK=recorded-identity and recorded-replay)
//   observed  no file: lean's own observation of the module's test (observed/test/headers.test.ts) gives the call, a case as
//             a recorded one is, with LEAN_NEW_UNIT_OBSERVE=1 (12 of 12; red under LEAN_BREAK=recorded-observe and
//             recorded-replay); off by default: with no opt-in no observation runs (observed-default)
//   pair      the pair path (a caller's row): the private helper changed, its exported caller's recorded call replayed
//             on both versions finds the difference no draw reaches (WITNESS on input 30; red under LEAN_BREAK=
//             recorded-replay and recorded-calls)
//   pair-buffer the pair path on a receiver: the recorded construction and earlier calls replayed in order on each side's
//             own instance; the changed header read differs (WITNESS on input 30; red under LEAN_BREAK=recorded-sequence)
//   additive  a calls file that names none of the unit's calls leaves the proposed test as with no file
//   reader    recorded.mjs in process: the order per receiver, the calls a nested one was made inside, the module match
//   node langs/ts/tests/recorded-replay.mjs            every check green
//   node langs/ts/tests/recorded-replay.mjs --break    each switch on the fixtures it guards: every check red
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sequenceOf, recordedOf, sameModule, callsOfDoc } from '../exec/recorded.mjs';
import { revive } from '../exec/observed.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = path.join(here, 'fixtures', 'recorded-replay');
const brk = process.argv.includes('--break');
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${got !== undefined ? `: ${got}` : ''}`); };
function lean(file, unit, calls, mechanism = null, extra = {}) {
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', ...extra }; delete env.LEAN_RECORDED_CALLS; if (!('LEAN_NEW_UNIT_OBSERVE' in extra)) delete env.LEAN_NEW_UNIT_OBSERVE; if (mechanism) env.LEAN_BREAK = mechanism; else delete env.LEAN_BREAK;
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(fx, file), '--unit', unit, '--n', '24', '--no-project', '--json', ...(calls ? ['--recorded', path.join(fx, calls)] : [])], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout); } catch { return { verdict: `unparsed (exit ${r.status})`, stderr: String(r.stderr).slice(-300) }; }
}
function pair(mechanism, dir = 'pair', unit = 'contentLengthOf') {
  const d = path.join(fx, dir), env = { ...process.env, LC_ALL: 'en_US.UTF-8' }; delete env.LEAN_RECORDED_CALLS; if (mechanism) env.LEAN_BREAK = mechanism; else delete env.LEAN_BREAK;
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--json', '--recorded', path.join(d, 'calls.json')], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout); } catch { return { verdict: `unparsed (exit ${r.status})` }; }
}
const proposed = (r) => (r.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
const reachedOf = (t) => t?.statements?.reached ?? 0;
const lineOf = (t, l) => !!t && (t.through?.reaches ?? null) !== null ? t.through.reaches.includes(l) : false;

const CHECKS = [
  ['headers', ['recorded-replay'], (m) => { const t = proposed(lean('headers.ts', 'readContentLength', 'headers.calls.json', m)); return { ok: !!t && t.statements.listed === 12 && reachedOf(t) === 12, got: t ? `reached ${reachedOf(t)} of ${t.statements.listed}` : 'no proposed test' }; }],
  ['through', ['recorded-replay'], (m) => { const t = proposed(lean('through.ts', 'headerValue', 'through.calls.json', m)); return { ok: !!t && !t.needs && (t.through?.callers ?? []).includes('contentLengthOf') && lineOf(t, 6), got: t ? `callers ${JSON.stringify(t.through?.callers ?? null)}, reaches ${JSON.stringify(t.through?.reaches ?? null)}, needs ${!!t.needs}` : 'no proposed test' }; }],
  ['buffer', ['recorded-sequence', 'recorded-replay'], (m) => { const t = proposed(lean('buffer.ts', 'MessageBuffer.tryReadHeaders', 'buffer.calls.json', m)); return { ok: !!t && reachedOf(t) >= 13, got: t ? `reached ${reachedOf(t)} of ${t.statements.listed}` : 'no proposed test' }; }],
  ['entries', ['recorded-identity', 'recorded-replay'], (m) => { const t = proposed(lean('entries.ts', 'VertexArrays.release', 'entries.calls.json', m)); return { ok: !!t && (t.statements?.lines ?? []).includes(15) && reachedOf(t) >= 6 && /const s100 = /.test(t.text ?? ''), got: t ? `reached ${reachedOf(t)} of ${t.statements.listed}` : 'no proposed test' }; }],
  ['observed', ['recorded-observe', 'recorded-replay'], (m) => { const r = lean(path.join('observed', 'src', 'headers.ts'), 'readContentLength', null, m, { LEAN_NEW_UNIT_OBSERVE: '1' }), t = proposed(r), o = r.certificate?.lanes?.B?.bound?.observed; return { ok: !!t && reachedOf(t) === 12 && o?.calls === 1, got: t ? `reached ${reachedOf(t)} of ${t.statements.listed}, observed ${JSON.stringify(o ?? null)}` : `no proposed test (${r.verdict})` }; }],
  ['pair-buffer', ['recorded-sequence', 'recorded-replay'], (m) => { const r = pair(m, 'pair-buffer', 'MessageBuffer.tryReadHeaders'), b = r.certificate?.lanes?.B ?? {}, w = (b.witnesses ?? [])[0]; return { ok: r.verdict === 'WITNESS' && w?.input === 30, got: `${r.verdict}, witness input ${w?.input ?? null}` }; }],
  ['pair', ['recorded-replay', 'recorded-calls'], (m) => { const r = pair(m), b = r.certificate?.lanes?.B ?? {}, w = (b.witnesses ?? [])[0]; return { ok: r.verdict === 'WITNESS' && w?.input === 30 && b.bound?.observed?.found?.recorded === 1 && b.bound?.observed?.inputs?.[0]?.file === 'through.test.ts', got: `${r.verdict}, witness input ${w?.input ?? null}, recorded ${b.bound?.observed?.found?.recorded ?? null}, file ${b.bound?.observed?.inputs?.[0]?.file ?? null}` }; }],
];
for (const [name, breaks, run] of CHECKS) {
  if (brk) for (const m of breaks) { const r = run(m); say(!r.ok, `${name} under LEAN_BREAK=${m} (red wanted)`, r.got); }
  else { const r = run(null); say(r.ok, name, r.got); }
}
if (!brk) {
  // additive: a file with none of the unit's calls (another module's) changes nothing the proposed test holds
  const off = proposed(lean('headers.ts', 'readContentLength', null)), other = proposed(lean('headers.ts', 'readContentLength', 'through.calls.json'));
  say(!!off && !!other && JSON.stringify({ ...off, timing: undefined }) === JSON.stringify({ ...other, timing: undefined }), 'additive: another module\'s calls leave the proposed test as with no file', off && other ? `${reachedOf(off)} / ${reachedOf(other)}` : 'no proposed test');
  // the observation is opt-in: by default a new unit runs none (bound.observed absent) and its test is the draws' alone
  { const r = lean(path.join('observed', 'src', 'headers.ts'), 'readContentLength', null), t = proposed(r), o = r.certificate?.lanes?.B?.bound?.observed;
    say(!!t && o === undefined && reachedOf(t) === 7, 'observed-default: off by default, no observation runs', t ? `reached ${reachedOf(t)} of ${t.statements.listed}, observed ${JSON.stringify(o ?? null)}` : `no proposed test (${r.verdict})`); }
  // the reader in process
  const all = callsOfDoc({ schema: 'lean-recorded-calls/v1', file: 'a/m.ts', calls: [
    { unit: 'C.m', args: [3], seq: 5, receiver: 1, test: 't', testFile: 'm.test.ts' },
    { unit: 'C.constructor', args: [], construct: true, seq: 0, receiver: 1, test: 't', testFile: 'm.test.ts' },
    { unit: 'C.add', args: [1], seq: 2, receiver: 1, test: 't', testFile: 'm.test.ts' },
    { unit: 'C.add', args: [9], seq: 3, receiver: 1, test: 't', testFile: 'm.test.ts', parent: 2 }, // made inside seq 2
    { unit: 'C.add', args: [7], seq: 1, receiver: 2, test: 't', testFile: 'm.test.ts' }, // another receiver
    { unit: 'C.add', args: [8], seq: 4, receiver: 1, test: 'u', testFile: 'm.test.ts' }, // another test
    { unit: 'C.m', args: [4], seq: 7, receiver: 1, test: 't', testFile: 'm.test.ts', parent: 6 }, { unit: 'C.wrap', args: [], seq: 6, receiver: 1, test: 't', testFile: 'm.test.ts' },
  ] });
  const seq = sequenceOf(all, all[0]).map((x) => `${x.unit}:${x.seq}`).join(',');
  say(seq === 'C.constructor:0,C.add:2', 'reader: one receiver\'s top-level calls of the same test, in order', seq);
  const inner = sequenceOf(all, all[6]).map((x) => `${x.unit}:${x.seq}`).join(',');
  say(inner === 'C.constructor:0,C.add:2,C.m:5', 'reader: a nested call\'s receiver history leaves out the call it was made inside', inner);
  const picked = recordedOf(all, { unit: 'C.m', names: ['/repo/a/m.ts'] });
  say(picked.length === 2 && picked[0].args[0] === 3 && picked[0].before.length === 2 && picked[0].before[0].construct, 'reader: the unit\'s calls, top-level first, each with its receiver\'s earlier calls', JSON.stringify(picked.map((p) => [p.args, p.before.length])));
  // the recorder's file holds both sides' runs: one side's calls (the candidate's), ids and seqs per side; a cycle inside
  // one capture is the bare { $id } of the object already revived
  const both = callsOfDoc({ schema: 'lean-recorded-calls/v1', calls: [
    { unit: 'C.constructor', file: 'a/m.ts', args: [], construct: true, seq: 0, receiver: 1, test: 't', testFile: 'm.test.ts', side: 'parent' },
    { unit: 'C.m', file: 'a/m.ts', args: [1], seq: 1, receiver: 1, test: 't', testFile: 'm.test.ts', side: 'parent' },
    { unit: 'C.constructor', file: 'a/m.ts', args: ['x'], construct: true, seq: 0, receiver: 1, test: 't', testFile: 'm.test.ts', side: 'candidate' },
    { unit: 'C.m', file: 'a/m.ts', args: [2], seq: 1, receiver: 1, test: 't', testFile: 'm.test.ts', side: 'candidate' },
  ] });
  const sided = recordedOf(both, { unit: 'C.m', names: ['/r/a/m.ts'] });
  say(sided.length === 1 && sided[0].args[0] === 2 && sided[0].before.length === 1 && sided[0].before[0].args[0] === 'x', 'reader: a file of both sides gives the candidate side\'s calls and its own receiver history', JSON.stringify(sided.map((p) => [p.args, p.before.map((b) => b.args)])));
  const ids = new Map(), cyc = revive({ $id: 4, name: 'n', self: { $id: 4 } }, { fake: (x) => x }, 'x', null, 0, ids);
  say(cyc && cyc.self === cyc && cyc.name === 'n' && !('$id' in cyc), 'reader: a cycle\'s bare { $id } is the object already revived');
  say(sameModule('a/m.ts', ['/x/repo/a/m.ts']) && !sameModule('a/m.ts', ['/x/repo/b/a-m.ts']) && sameModule(null, ['/y']), 'reader: a call\'s module by its path from the root');
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
