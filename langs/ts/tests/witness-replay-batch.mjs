#!/usr/bin/env node
// tests/witness-replay-batch.mjs (design/witness-replay.md): the list entry exec/replay-batch.mjs, many witnesses in one
// process, each answering as it does alone (exec/replay-witness.mjs).
//   state       two units of one module, the first writing a module binding the second reads: in one list, after the
//               first, the second answers as it does alone (the module's state of an item is never another's)
//   streams     a difference of the change, one of Math.random and one of the clock, in one list with the state items:
//               repeats, does not repeat, repeats (the clock read is the new side's alone: a place of the trace), as alone
//   missing     an item whose unit the files lack: cannot be replayed, and the items after it still answer
//   bound       a list run with --item-seconds 0.2: an item past it answers cannot be replayed with the bound and ends
//               its child, a new child takes the items after it, every other item answers as alone, every item has a line
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { runPair } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-batch-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const pair = (name, parentText, candidateText) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'parent.ts'), parentText); fs.writeFileSync(path.join(d, 'candidate.ts'), candidateText); return d; };
const fn = (ret, body) => `export function f(n: number): ${ret} { return ${body}; }\n`;
const mod = (k) => `let count = 0;\nexport function bump(n: number): number { count += 1; return n + count${k}; }\nexport function peek(n: number): number { return count * 2 + n${k}; }\n`;
const dirs = { state: pair('state', mod(''), mod(' + 1')), known: pair('known', fn('number', 'n + 1'), fn('number', 'n + 2')), random: pair('random', fn('number', 'n'), fn('number', 'n + Math.random()')), clock: pair('clock', fn('string', 'String(n)'), fn('string', 'String(n) + Date.now()')) };
const items = [];
const add = async (dir, unit) => {
  const res = await runPair({ parent: path.join(dir, 'parent.ts'), candidate: path.join(dir, 'candidate.ts'), unit, n: 30, seed: 1, project: false });
  check(res?.verdict === 'WITNESS' && Number.isInteger(res?.witnesses?.[0]?.input), `normal ${path.basename(dir)} ${unit}: WITNESS on a drawn input (${res?.verdict})`);
  const it = { parent: path.join(dir, 'parent.ts'), candidate: path.join(dir, 'candidate.ts'), unit, witness: { witness: res?.witnesses?.[0], bound: res?.bound }, project: false, n: 30 };
  items.push(it); return it;
};
await add(dirs.state, 'bump'); await add(dirs.state, 'peek'); await add(dirs.known, 'f'); await add(dirs.random, 'f'); await add(dirs.clock, 'f');
items.splice(2, 0, { parent: path.join(dirs.known, 'parent.ts'), candidate: path.join(dirs.known, 'candidate.ts'), unit: 'absent', witness: items[2].witness, project: false, n: 30 });
const alone = (it) => { const wf = path.join(tmp, `alone-${n}-${it.unit}.json`); fs.writeFileSync(wf, JSON.stringify(it.witness)); const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-witness.mjs'), '--parent', it.parent, '--candidate', it.candidate, '--unit', it.unit, '--witness', wf, '--no-project', '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout).slice(-200) }; } };
const batch = (extra = []) => { const lf = path.join(tmp, `list-${n}.jsonl`); fs.writeFileSync(lf, items.map((x) => JSON.stringify(x)).join('\n') + '\n'); const r = spawnSync(process.execPath, [path.join(here, '..', 'exec', 'replay-batch.mjs'), '--list', lf, ...extra], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 24 }); const ls = r.stdout.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { unreadable: l.slice(0, 200) }; } }); return { status: r.status, lines: ls.filter((l) => !l.done), done: ls.find((l) => l.done) ?? null, stderr: r.stderr.slice(-300) }; };
const want = ['repeats', 'repeats', 'cannot be replayed', 'repeats', 'does not repeat', 'repeats']; // the clock item: the new side alone reads the clock, a place of the trace (the lead's ruling of 24 Nov)
const alones = items.map((it) => alone(it));
check(JSON.stringify(alones.map((x) => x.result)) === JSON.stringify(want), `alone: ${alones.map((x) => x.result).join(', ')}`);
const b = batch();
check(b.status === 0 && b.lines.length === items.length && b.lines.every((l, k) => l.k === k), `list: one line an item in the order given, exit 0 (status ${b.status}, ${b.lines.length} lines of ${items.length}; ${b.stderr})`);
for (const [k, it] of items.entries()) check(b.lines[k]?.result === alones[k]?.result, `list item ${k} ${path.basename(path.dirname(it.parent))} ${it.unit}: ${b.lines[k]?.result} as alone (${alones[k]?.result}; ${String(b.lines[k]?.why ?? '').slice(0, 120)})`);
check(b.done?.items === items.length && b.done?.answered === items.length && b.done?.processes === 1, `list: the final line counts ${items.length} items answered by one process (${JSON.stringify(b.done)})`);
const s = batch(['--item-seconds', '0.2']);
const cut = s.lines.filter((l) => /bound of 0.2 s/.test(l.why ?? ''));
check(s.status === 0 && s.lines.length === items.length && cut.length >= 1 && s.done?.processes >= cut.length && s.done?.processes <= cut.length + 1 && s.lines.every((l, k) => cut.includes(l) || l.result === alones[k]?.result), `bound: ${cut.length} item(s) past the bound answer cannot be replayed with it, each ending its child (${s.done?.processes} processes), every other item answers as alone, and the call ends with a line for each of ${s.lines.length} (${JSON.stringify(s.done)})`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`witness-replay-batch: ${n - bad} of ${n} checks pass`);
process.exit(bad ? 1 : 0);
