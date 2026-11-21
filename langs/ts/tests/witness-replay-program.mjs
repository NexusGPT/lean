#!/usr/bin/env node
// tests/witness-replay-program.mjs (design/witness-replay.md): a program witness (method calls on one instance) keeps its
// program as data (programData) and the entries replay it:
//   program     a class whose size() changes its threshold (> 2 against >= 2): the program inc, inc, size repeats
//   random      the same divergence made by Math.random: does not repeat
//   stale       the program witness with a command no method answers: cannot be replayed
//   text        the program witness without programData (as kept before): cannot be replayed, named as steps only
//   list        the four in one list: each as alone
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { runPair } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-program-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const cls = (cond, big) => `export class Counter { n = 0; inc(): number { this.n++; return this.n; } size(): string { return ${cond} ? ${big} : "small"; } }\n`;
const pair = (name, p, c) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'parent.ts'), p); fs.writeFileSync(path.join(d, 'candidate.ts'), c); return d; };
const single = (it) => { const wf = path.join(tmp, `w-${n}.json`); fs.writeFileSync(wf, JSON.stringify(it.witness)); const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', it.parent, '--candidate', it.candidate, '--unit', it.unit, '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout).slice(-200) }; } };
const items = [];
const programWitness = async (name, p, c) => {
  const d = pair(name, p, c);
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'Counter.size', n: 30, seed: 1, project: false });
  const w = (res?.witnesses ?? []).find((x) => typeof x?.input === 'string' && /^program \d+$/.test(x.input));
  check(res?.verdict === 'WITNESS' && !!w && Array.isArray(w.programData), `normal ${name}: a program witness with its program as data (${res?.verdict}; ${JSON.stringify(w?.programData ?? null).slice(0, 160)})`);
  return { d, w, bound: res?.bound };
};
const add = (d, w, bound, want, label) => { const it = { parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'Counter.size', witness: { witness: w, bound }, project: false, n: 30, want, label }; items.push(it); return it; };
const s = await programWitness('program', cls('this.n > 2', '"big"'), cls('this.n >= 2', '"big"'));
const r = await programWitness('random', cls('this.n > 2', '"big"'), cls('this.n >= 2', '"big" + Math.random()'));
if (s.w) {
  const j = single(add(s.d, s.w, s.bound, 'repeats', 'program')); check(j?.result === 'repeats', `program: repeats (${JSON.stringify(j).slice(0, 240)})`);
  const stale = { ...s.w, programData: s.w.programData.map((c, k) => (k === 0 ? { ...c, method: 'absentMethod' } : c)) };
  const k = single(add(s.d, stale, s.bound, 'cannot be replayed', 'stale')); check(k?.result === 'cannot be replayed', `stale: cannot be replayed (${JSON.stringify(k).slice(0, 240)})`);
  const { programData, ...textOnly } = s.w;
  const t = single(add(s.d, textOnly, s.bound, 'cannot be replayed', 'text')); check(t?.result === 'cannot be replayed' && /no programData/.test(t?.why ?? ''), `text: cannot be replayed (${JSON.stringify(t).slice(0, 240)})`);
}
if (r.w) { const j = single(add(r.d, r.w, r.bound, 'does not repeat', 'random')); check(j?.result === 'does not repeat', `random: does not repeat (${JSON.stringify(j).slice(0, 240)})`); }
const lf = path.join(tmp, 'list.jsonl'); fs.writeFileSync(lf, items.map(({ want, label, ...x }) => JSON.stringify(x)).join('\n') + '\n');
const b = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-batch.mjs'), '--list', lf], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 });
const lines = b.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => !l.done);
check(b.status === 0 && lines.length === items.length && lines.every((l, k) => l.result === items[k].want), `list: ${lines.map((l, k) => `${items[k].label} ${l.result}`).join(', ')} (status ${b.status})`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay-program: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
