#!/usr/bin/env node
// tests/witness-replay-module.mjs (design/witness-replay.md): the replay of a module unit's witness (its input: a seeded
// evaluation of the module, exec/run.mjs runModuleUnit), by the single entry and by the list entry:
//   export      an exported value the change alters (1 against 2): repeats
//   random      an export made by Math.random: does not repeat
//   clock       an export the new side alone makes from Date.now: repeats at a place of the trace (the load of the new
//               side reads the clock; the value it made moves and is never counted; the lead's ruling of 24 Nov)
//   where       the export witness as a row keeps it without its two full results (args, input, where): repeats
//   list        the four in one list: each as alone
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { runPair } = await import('../exec/run.mjs');
const { MODULE_UNIT } = await import('../common.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-module-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const pair = (name, p, c) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'parent.ts'), p); fs.writeFileSync(path.join(d, 'candidate.ts'), c); return d; };
const cases = [
  ['export', 'export const x = 1;\n', 'export const x = 2;\n', 'repeats'],
  ['random', 'export const r = 0.5;\n', 'export const r = Math.random();\n', 'does not repeat'],
  ['clock', 'export const t = 0;\n', 'export const t = Date.now();\n', 'repeats'],
];
const single = (it) => { const wf = path.join(tmp, `w-${n}.json`); fs.writeFileSync(wf, JSON.stringify(it.witness)); const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', it.parent, '--candidate', it.candidate, '--unit', MODULE_UNIT, '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout).slice(-200) }; } };
const items = [];
for (const [name, p, c, want] of cases) {
  const d = pair(name, p, c);
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: MODULE_UNIT, n: 30, seed: 1, project: false });
  const w = res?.witnesses?.[0];
  check(res?.verdict === 'WITNESS' && Number.isInteger(w?.input), `normal ${name}: the module unit is WITNESS on an evaluation (${res?.verdict}, input ${w?.input})`);
  if (!w) continue;
  const it = { parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: MODULE_UNIT, witness: { witness: w, bound: res.bound }, project: false, n: 30, want };
  items.push(it);
  const j = single(it); check(j?.result === want, `${name}: ${want} (${JSON.stringify(j).slice(0, 260)})`);
  if (name === 'clock') check(j?.judged === 'stable places' && (j?.stable ?? []).length > 0 && j.stable.every((s) => String(s.path).startsWith('/trace')), `clock: the stable place is the call on the trace, never the value it made (${JSON.stringify(j?.stable ?? null).slice(0, 200)})`);
  if (name === 'export') { const { parent, candidate, ...rest } = w; const wi = { ...it, witness: { witness: rest, bound: res.bound } }; items.push(wi); const k = single(wi); check(k?.result === 'repeats' && k?.judged === 'where', `where: repeats from the recorded difference alone (${JSON.stringify(k).slice(0, 260)})`); }
}
const lf = path.join(tmp, 'list.jsonl'); fs.writeFileSync(lf, items.map(({ want, ...x }) => JSON.stringify(x)).join('\n') + '\n');
const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-batch.mjs'), '--list', lf], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 });
const lines = r.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => !l.done);
check(r.status === 0 && lines.length === items.length && lines.every((l, k) => l.result === (k === 1 ? 'repeats' : items[k].want)), `list: ${lines.map((l) => l.result).join(', ')} (status ${r.status})`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay-module: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
