#!/usr/bin/env node
// tests/witness-replay-recipe.mjs (design/witness-replay.md): a search witness keeps its recipe as data (recipeData) and
// the entries replay it:
//   search      a difference the search finds by changing a world answer (code 409): repeats
//   random      the same search difference made by Math.random: does not repeat
//   stale       the search witness with its recipe changed to one that no longer applies (an argument path absent):
//               cannot be replayed
//   world-stale the search witness with its world change moved to a place the unit never asks: cannot be replayed
//   text        the search witness without recipeData (as kept before): cannot be replayed, named as text only
//   list        the five in one list: each as alone
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { runPair } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-recipe-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const src = (ret) => `export async function f(api: { get(): Promise<{ ok: boolean; code: number }> }): Promise<number> { const r = await api.get(); if (!r.ok && r.code === 409) return ${ret}; return 0; }\n`;
const pair = (name, p, c) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'parent.ts'), p); fs.writeFileSync(path.join(d, 'candidate.ts'), c); return d; };
const single = (it) => { const wf = path.join(tmp, `w-${n}.json`); fs.writeFileSync(wf, JSON.stringify(it.witness)); const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', it.parent, '--candidate', it.candidate, '--unit', 'f', '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout).slice(-200) }; } };
const items = [];
const searchWitness = async (name, p, c) => {
  const d = pair(name, p, c);
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', n: 30, seed: 1, project: false });
  const w = (res?.witnesses ?? []).find((x) => x?.input?.source === 'search');
  check(res?.verdict === 'WITNESS' && !!w && !!w.recipeData?.recipe, `normal ${name}: a search witness with its recipe as data (${res?.verdict}; ${JSON.stringify(w?.recipeData ?? null).slice(0, 160)})`);
  return { d, w, bound: res?.bound };
};
const add = (d, w, bound, want, label) => { const it = { parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', witness: { witness: w, bound }, project: false, n: 30, want, label }; items.push(it); return it; };
const s = await searchWitness('search', src('1'), src('2'));
const r = await searchWitness('random', src('1'), src('2 + Math.random()'));
if (s.w) {
  const it = add(s.d, s.w, s.bound, 'repeats', 'search'); const j = single(it); check(j?.result === 'repeats', `search: repeats (${JSON.stringify(j).slice(0, 240)})`);
  const stale = { ...s.w, recipeData: { ...s.w.recipeData, recipe: { ...s.w.recipeData.recipe, changes: [{ op: 'set', at: [0, 'absent', 'deeper'], value: 1 }] } } };
  const i2 = add(s.d, stale, s.bound, 'cannot be replayed', 'stale'); const k = single(i2); check(k?.result === 'cannot be replayed' && /harness/.test(k?.why ?? ''), `stale: cannot be replayed (${JSON.stringify(k).slice(0, 240)})`);
  const moved = { ...s.w, recipeData: { ...s.w.recipeData, recipe: { ...s.w.recipeData.recipe, changes: s.w.recipeData.recipe.changes.map((c) => (c.op === 'world' ? { ...c, at: [c.at[0], 'arg0.never()#1', ...c.at.slice(2)] } : c)) } } };
  const i3 = add(s.d, moved, s.bound, 'cannot be replayed', 'world-stale'); const m = single(i3); check(m?.result === 'cannot be replayed' && /never asked/.test(m?.why ?? ''), `world-stale: cannot be replayed (${JSON.stringify(m).slice(0, 240)})`);
  const { recipeData, ...textOnly } = s.w;
  const i4 = add(s.d, textOnly, s.bound, 'cannot be replayed', 'text'); const t = single(i4); check(t?.result === 'cannot be replayed' && /only as text/.test(t?.why ?? ''), `text: cannot be replayed (${JSON.stringify(t).slice(0, 240)})`);
}
if (r.w) { const it = add(r.d, r.w, r.bound, 'does not repeat', 'random'); const j = single(it); check(j?.result === 'does not repeat', `random: does not repeat (${JSON.stringify(j).slice(0, 240)})`); }
const lf = path.join(tmp, 'list.jsonl'); fs.writeFileSync(lf, items.map(({ want, label, ...x }) => JSON.stringify(x)).join('\n') + '\n');
const b = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-batch.mjs'), '--list', lf], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 });
const lines = b.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => !l.done);
check(b.status === 0 && lines.length === items.length && lines.every((l, k) => l.result === items[k].want), `list: ${lines.map((l, k) => `${items[k].label} ${l.result}`).join(', ')} (status ${b.status})`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay-recipe: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
