#!/usr/bin/env node
// tests/replay-throw.mjs (m-hard-ask, design/witness-replay.md): the replay entries never lose a throw's place, and never
// throw at a witness with no input. Counted, never timed:
//   A. a record that holds no witness input (a PASS-bounded verdict), through the list entry (exec/replay-batch.mjs):
//      `cannot be replayed`, why "the witness holds no input"
//   B. the same under LEAN_BREAK=replay-no-input (the judge throws, as before): the line is "the replay threw: ..." and names
//      at most 3 frames inside lean, the judge's own file among them as `<lean>/exec/replay-judge.mjs`, in at most 600 characters
//   C. threwLine on an error thrown 10 calls deep in this file (inside lean) with a 1000-character message: 3 frames, 600
//      characters at most
// `node tests/replay-throw.mjs` passes; `--break` (LEAN_BREAK=replay-threw-frames,replay-no-input) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const brk = (extra) => [process.env.LEAN_BREAK, BREAK ? 'replay-threw-frames,replay-no-input' : null, extra].filter(Boolean).join(',');
if (BREAK) process.env.LEAN_BREAK = brk(null); // the switches for this process too (check C)
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'replay-throw-'));
const src = 'export function f(s: string): number { return s.length; }\n';
const P = path.join(tmp, 'parent.ts'), C = path.join(tmp, 'candidate.ts'); fs.writeFileSync(P, src); fs.writeFileSync(C, src);
const listOf = (extra) => {
  const items = path.join(tmp, `items-${n}.jsonl`);
  fs.writeFileSync(items, JSON.stringify({ parent: P, candidate: C, unit: 'f', witness: { verdict: 'PASS-bounded', unit: 'f' }, project: false }) + '\n');
  const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-batch.mjs'), '--list', items], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: brk(extra) } });
  const lines = String(r.stdout).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  return lines.find((x) => x.k === 0) ?? { result: null, why: `no line (exit ${r.status}): ${String(r.stderr).slice(-200)}` };
};
const a = listOf(null);
check(a.result === 'cannot be replayed' && a.why === 'the witness holds no input', `A. no witness input: ${a.result}: ${String(a.why).slice(0, 160)}`);
const b = listOf('replay-no-input'), why = String(b.why ?? ''), frames = why.split(' | ').slice(1);
check(why.startsWith('the replay threw: ') && frames.length >= 1 && frames.length <= 3 && frames.some((f) => f.includes('<lean>/exec/replay-judge.mjs')) && why.length <= 600, `B. the judge's throw names its place: ${frames.length} frame(s), ${why.length} characters: ${why.slice(0, 220)}`);
let threwLine = null; try { ({ threwLine } = await import('../exec/replay-threw.mjs')); } catch (e) { threwLine = null; }
const deep = (k) => { if (k === 0) throw new Error('x'.repeat(1000)); return deep(k - 1); };
let line = ''; try { deep(10); } catch (e) { line = threwLine ? threwLine(e) : ''; }
const fr = line.split(' | ').slice(1);
check(!!threwLine && fr.length === 3 && line.length <= 600, `C. a throw 10 calls deep: ${fr.length} frame(s) kept (3), ${line.length} characters (at most 600)`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `replay-throw: ${bad} of ${n} check(s) failed` : `replay-throw: ${n} checks pass`);
process.exit(bad ? 1 : 0);
