#!/usr/bin/env node
// tests/witness-replay.mjs (design/witness-replay.md): the entry exec/replay-witness.mjs on witnesses lane B gave:
//   known       a difference of the change (n + 1 against n + 2): repeats
//   random      a difference made by Math.random (n against n + Math.random()): does not repeat
//   clock       a clock value only the new side reads (String(n) against String(n) + Date.now()): repeats at a place
//               of the trace (the call, which holds no value); the returned value moves and is never counted
//               (the lead's ruling of 24 Nov, design/witness-replay.md "A difference that holds at one place")
//   search      the known witness with its input set to a search recipe: cannot be replayed (never guessed)
//   other-args  the known witness with its arguments changed: cannot be replayed (the draw does not give them)
//   normal      a normal run of each pair (no opts.replay) keeps its verdict: WITNESS, as lane B gives it
//   where-*     the same witnesses as a row keeps them when it drops the two full results (args, input, where):
//               known repeats, random does not repeat, other arguments cannot be replayed
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { runPair } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const pair = (name, body0, body1) => {
  const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), `export function f(n: number): ${body0[0]} { return ${body0[1]}; }\n`);
  fs.writeFileSync(path.join(d, 'candidate.ts'), `export function f(n: number): ${body1[0]} { return ${body1[1]}; }\n`);
  return d;
};
const replay = (d, witness) => {
  const wf = path.join(d, `witness-${n}.json`); fs.writeFileSync(wf, JSON.stringify(witness));
  const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'f', '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 });
  let j = null; try { j = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { j = { error: (r.stderr || r.stdout).slice(-300) }; }
  return j;
};
const cases = [
  ['known', ['number', 'n + 1'], ['number', 'n + 2'], 'repeats'],
  ['random', ['number', 'n'], ['number', 'n + Math.random()'], 'does not repeat'],
  ['clock', ['string', 'String(n)'], ['string', 'String(n) + Date.now()'], 'repeats'],
];
let known = null, knownDir = null; const whereOnly = (w) => { const { parent, candidate, ...rest } = w; return rest; };
for (const [name, p, c, want] of cases) {
  const d = pair(name, p, c);
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', n: 30, seed: 1, project: false });
  check(res?.verdict === 'WITNESS' && Number.isInteger(res?.witnesses?.[0]?.input), `normal ${name}: lane B gives WITNESS on a drawn input (${res?.verdict}, input ${res?.witnesses?.[0]?.input})`);
  if (res?.verdict !== 'WITNESS') continue;
  const w = res.witnesses[0]; if (name === 'known') { known = w; knownDir = d; }
  const j = replay(d, { witness: w, bound: res.bound });
  check(j?.result === want, `${name}: ${want} (${JSON.stringify(j).slice(0, 300)})`);
  if (name === 'clock') check(j?.judged === 'stable places' && (j?.stable ?? []).length > 0 && j.stable.every((s) => String(s.path).startsWith('/trace')), `clock: the stable place is the call on the trace, never the returned value (${JSON.stringify(j?.stable ?? null).slice(0, 200)})`);
  if (name !== 'clock') { const k = replay(d, { witness: whereOnly(w), bound: res.bound }); check(k?.result === want && k?.judged !== 'both results', `where-${name}: ${want} from the recorded difference alone (${JSON.stringify(k).slice(0, 300)})`); }
}
if (known) {
  const s = replay(knownDir, { ...known, input: { source: 'search', from: known.input, changes: ['arg0 := 7'] } });
  check(s?.result === 'cannot be replayed' && /not a drawn one/.test(s?.why ?? ''), `search: cannot be replayed (${JSON.stringify(s).slice(0, 240)})`);
  const o = replay(knownDir, { ...known, args: [123456789] });
  check(o?.result === 'cannot be replayed' && /not the recorded one/.test(o?.why ?? ''), `other-args: cannot be replayed (${JSON.stringify(o).slice(0, 240)})`);
  const ow = replay(knownDir, { ...whereOnly(known), args: [123456789] });
  check(ow?.result === 'cannot be replayed' && /not the recorded one/.test(ow?.why ?? ''), `where-other-args: cannot be replayed (${JSON.stringify(ow).slice(0, 240)})`);
} else check(false, 'search and other-args: no known witness to start from');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
