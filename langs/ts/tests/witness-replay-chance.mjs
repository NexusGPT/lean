#!/usr/bin/env node
// tests/witness-replay-chance.mjs (design/witness-replay.md): the moved replay moves every source of chance the fakes give
// on both sides alike, not only the clock and Math.random:
//   uuid        a crypto.randomUUID() only the new side takes: repeats at a place of the trace (the call), never at
//               the value it made (the lead's ruling of 24 Nov, design/witness-replay.md "A difference that holds at one place")
//   bytes       the same of crypto.randomBytes()
//   values      the same of crypto.getRandomValues()
//   value-only  both sides take one randomUUID() and return another part of it: the calls are alike, only the
//               chance-made values differ, and they move: does not repeat
//   alike       both sides take a randomUUID() alike and differ elsewhere (n + 1 against n + 2): repeats
//   list        the four in one list: each as alone
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { runPair } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-chance-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const imp = "import { randomUUID, randomBytes, getRandomValues } from 'crypto';\n";
const cases = [
  ['uuid', 'return String(n);', 'return String(n) + randomUUID();', 'string', 'repeats', 'trace'],
  ['bytes', 'return String(n);', "return String(n) + randomBytes(4).toString('hex');", 'string', 'repeats', 'trace'],
  ['values', 'return String(n);', 'return String(n) + getRandomValues(new Uint8Array(4)).join(",");', 'string', 'repeats', 'trace'],
  ['value-only', 'return String(n) + randomUUID().slice(0, 4);', 'return String(n) + randomUUID().slice(4, 8);', 'string', 'does not repeat'],
  ['alike', 'const id = randomUUID(); return id.length + n + 1;', 'const id = randomUUID(); return id.length + n + 2;', 'number', 'repeats'],
];
const single = (it) => { const wf = path.join(tmp, `w-${n}.json`); fs.writeFileSync(wf, JSON.stringify(it.witness)); const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', it.parent, '--candidate', it.candidate, '--unit', 'f', '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout).slice(-200) }; } };
const items = [];
for (const [name, p, c, ret, want, place] of cases) {
  const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), `${imp}export function f(n: number): ${ret} { ${p} }\n`);
  fs.writeFileSync(path.join(d, 'candidate.ts'), `${imp}export function f(n: number): ${ret} { ${c} }\n`);
  const res = await runPair({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', n: 30, seed: 1, project: false });
  const w = res?.witnesses?.[0];
  check(res?.verdict === 'WITNESS' && Number.isInteger(w?.input), `normal ${name}: WITNESS on a drawn input (${res?.verdict})`);
  if (!w) continue;
  const it = { parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: 'f', witness: { witness: w, bound: res.bound }, project: false, n: 30, want, name };
  items.push(it);
  const j = single(it); check(j?.result === want, `${name}: ${want} (${JSON.stringify(j).slice(0, 240)})`);
  if (place === 'trace') check(j?.judged === 'stable places' && (j?.stable ?? []).length > 0 && j.stable.every((s) => String(s.path).startsWith('/trace')), `${name}: the stable places are calls on the trace, never the value the call made (${JSON.stringify(j?.stable ?? null).slice(0, 200)})`);
}
const lf = path.join(tmp, 'list.jsonl'); fs.writeFileSync(lf, items.map(({ want, name, ...x }) => JSON.stringify(x)).join('\n') + '\n');
const b = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-batch.mjs'), '--list', lf], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 });
const lines = b.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => !l.done);
check(b.status === 0 && lines.length === items.length && lines.every((l, k) => l.result === items[k].want), `list: ${lines.map((l, k) => `${items[k].name} ${l.result}`).join(', ')} (status ${b.status})`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay-chance: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
