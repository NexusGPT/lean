#!/usr/bin/env node
// tests/witness-replay-stable.mjs (design/witness-replay.md, "A difference that holds at one place"): the judge reads
// the PLACES of a difference, through the entry exec/replay-witness.mjs on witnesses lane B gave. Counted, never timed.
//   beside          a difference of the change beside a clock value both sides return ({ total: n + 1, at: Date.now() }
//                   against { total: n + 2, at: Date.now() }): repeats, judged by its stable places; total is one, at is none
//   mixed           a difference of the change beside a value the random source makes other on each side: repeats, and
//                   the random value's place is counted as moved
//   only-random     a difference the random source alone makes: does not repeat (no place keeps its pair of values)
//   clock-read      a clock value only the new side reads and returns (String(n) against String(n) + Date.now()): the
//                   returned value moves with the clock, and the list of calls differs in one same way in both runs
//                   (the new side reads the clock, the old side does not): repeats at a place of the trace, never
//                   at the returned value. Both sides get the same clock stream in a replay, so two sides that
//                   make the same calls never differ there
//   rerecord        the known difference with another recorded parent result (a record made in another state of the
//                   run that found it): repeats, and the fresh results come back as the witness recorded again
//   where-rerecord  the same as a row keeps it (args, input, where) with another recorded value at the field: repeats
//   rerecord-none   a record not given again over a difference the random source alone makes: does not repeat, in the
//                   words of the record not given again
//   off             LEAN_BREAK=replay-stable-paths: beside and rerecord answer does not repeat, as before
// `node tests/witness-replay-stable.mjs` passes; `--break` (the switch for every replay) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const brk = (extra) => [process.env.LEAN_BREAK, BREAK ? 'replay-stable-paths' : null, extra].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'witness-replay-stable-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const short = (j) => String(JSON.stringify(j) ?? 'none').slice(0, 420);
const pair = (name, type, body0, body1) => {
  const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), `export function f(n: number): ${type} { return ${body0}; }\n`);
  fs.writeFileSync(path.join(d, 'candidate.ts'), `export function f(n: number): ${type} { return ${body1}; }\n`);
  return d;
};
let files = 0;
const replay = (d, witness, extra) => {
  const wf = path.join(d, `witness-${files++}.json`); fs.writeFileSync(wf, JSON.stringify(witness));
  const env = { ...process.env }; const b = brk(extra); if (b) env.LEAN_BREAK = b; else delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'f', '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env });
  let j = null; try { j = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { j = { error: (r.stderr || r.stdout).slice(-300) }; }
  return j;
};
const found = async (name, type, p, c) => {
  const d = pair(name, type, p, c);
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', n: 30, seed: 1, project: false });
  const ok = res?.verdict === 'WITNESS' && Number.isInteger(res?.witnesses?.[0]?.input);
  check(ok, `normal ${name}: lane B gives WITNESS on a drawn input (${res?.verdict}, input ${res?.witnesses?.[0]?.input})`);
  return ok ? { d, w: res.witnesses[0], bound: res.bound } : null;
};
const paths = (j) => (j?.stable ?? []).map((s) => String(s.path));
const whereOnly = (w) => { const { parent, candidate, ...rest } = w; return rest; };

const beside = await found('beside', '{ total: number; at: number }', '({ total: n + 1, at: Date.now() })', '({ total: n + 2, at: Date.now() })');
if (beside) {
  const j = replay(beside.d, { witness: beside.w, bound: beside.bound });
  check(j?.result === 'repeats' && j?.judged === 'stable places', `beside: repeats, judged by its stable places (${short(j)})`);
  check(paths(j).some((p) => p.endsWith('/total')) && !paths(j).some((p) => p.endsWith('/at')), `beside: total is a stable place, the clock value is none (${paths(j).join(' ')})`);
  const off = replay(beside.d, { witness: beside.w, bound: beside.bound }, 'replay-stable-paths');
  check(off?.result === 'does not repeat', `off beside: does not repeat under the switch, as before (${short(off)})`);
}
const mixed = await found('mixed', '{ total: number; tag: string }', "({ total: n + 1, tag: 'p' + Math.random() })", "({ total: n + 2, tag: 'c' + Math.random() })");
if (mixed) {
  const j = replay(mixed.d, { witness: mixed.w, bound: mixed.bound });
  check(j?.result === 'repeats' && paths(j).some((p) => p.endsWith('/total')) && !paths(j).some((p) => p.endsWith('/tag')), `mixed: repeats at total, never at the random value (${short(j)})`);
  check(Number(j?.movedPlaces) >= 1, `mixed: the random value's place is counted as moved (${j?.movedPlaces})`);
}
const rnd = await found('only-random', 'number', 'n', 'n + Math.random()');
if (rnd) {
  const j = replay(rnd.d, { witness: rnd.w, bound: rnd.bound });
  check(j?.result === 'does not repeat' && !j?.stable, `only-random: does not repeat, no stable place (${short(j)})`);
  const t = replay(rnd.d, { witness: { ...rnd.w, parent: { ...rnd.w.parent, recordedElsewhere: 1 } }, bound: rnd.bound });
  check(t?.result === 'does not repeat' && /other results than the witness/.test(t?.why ?? '') && !t?.rerecorded, `rerecord-none: a record not given again over a random difference does not repeat (${short(t)})`);
}
const clk = await found('clock-read', 'string', 'String(n)', 'String(n) + Date.now()');
if (clk) {
  const j = replay(clk.d, { witness: clk.w, bound: clk.bound });
  check(j?.result === 'repeats' && paths(j).length > 0 && paths(j).every((p) => p.startsWith('/trace')), `clock-read: repeats at the trace alone, the new side reads the clock (${short(j)})`);
  check(Number(j?.movedPlaces) >= 1, `clock-read: the returned value's place is counted as moved (${j?.movedPlaces})`);
  const off = replay(clk.d, { witness: clk.w, bound: clk.bound }, 'replay-stable-paths');
  check(off?.result === 'does not repeat', `off clock-read: does not repeat under the switch, as before (${short(off)})`);
}
// the same clock read on BOTH sides and no other difference: lane B gives no witness at all (the two sides get one clock
// stream), so nothing is replayed: the control of the rule above
{
  const d = pair('clock-both', 'string', 'String(n) + Date.now()', 'String(n) + Date.now()');
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', n: 30, seed: 1, project: false });
  check(res?.verdict !== 'WITNESS', `clock-both: two sides that read the clock the same way give no witness (${res?.verdict})`);
}
const known = await found('known', 'number', 'n + 1', 'n + 2');
if (known) {
  const plain = replay(known.d, { witness: known.w, bound: known.bound });
  check(plain?.result === 'repeats' && plain?.judged === 'both results' && !plain?.rerecorded, `known: repeats by both recorded results, nothing recorded again (${short(plain)})`);
  const other = { ...known.w, parent: { ...known.w.parent, recordedElsewhere: 1 } };
  const j = replay(known.d, { witness: other, bound: known.bound });
  check(j?.result === 'repeats' && j?.judged === 'stable places', `rerecord: a record not given again repeats by two fresh runs (${short(j)})`);
  check(JSON.stringify(j?.rerecorded?.parent) === JSON.stringify(known.w.parent) && JSON.stringify(j?.rerecorded?.candidate) === JSON.stringify(known.w.candidate), `rerecord: the fresh results come back as the witness recorded again (${short(j?.rerecorded)})`);
  const off = replay(known.d, { witness: other, bound: known.bound }, 'replay-stable-paths');
  check(off?.result === 'does not repeat' && /other results than the witness/.test(off?.why ?? ''), `off rerecord: does not repeat under the switch, as before (${short(off)})`);
  if (known.w.where && typeof known.w.where === 'object') {
    const k = replay(known.d, { witness: { ...whereOnly(known.w), where: { ...known.w.where, parent: 'recorded elsewhere' } }, bound: known.bound });
    check(k?.result === 'repeats' && k?.judged === 'stable places', `where-rerecord: a row's difference not given again repeats by two fresh runs (${short(k)})`);
  } else check(false, 'where-rerecord: the known witness holds no where');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay-stable: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
