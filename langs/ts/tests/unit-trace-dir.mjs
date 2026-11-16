#!/usr/bin/env node
// (lane m-speed) LEAN_UNIT_TRACE_DIR (ci/supervise.mjs): with LEAN_UNIT_TRACE=1, a worker's trace lines are kept in
// <dir>/<run>.trace.jsonl after a first line naming the run; without either variable no file is written.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { supervise } from '../ci/supervise.mjs';
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const say = "console.error('lean unit-trace ' + JSON.stringify({ unit: 'a', verdict: 'WITNESS', cpuMs: 12, phases: { search: 10 } })); console.error('lean new-unit-trace ' + JSON.stringify({ unit: 'b', verdict: 'NEW', phases: { load: 3 } })); console.error('lean unit-lap ' + JSON.stringify({ file: 'x.ts', unit: 'a', caller: false, at: 0, startMs: 5, endMs: 9 })); console.error('other words');";
const run = async (env) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'utd-run-')); try { await supervise(dir, { command: process.execPath, args: ['-e', say], timeoutMs: 60000, env }); } catch { /* no tasks in this folder */ } return dir; };
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'utd-out-'));
const d1 = await run({ ...process.env, LEAN_UNIT_TRACE: '1', LEAN_UNIT_TRACE_DIR: out });
const f = path.join(out, `${path.basename(d1)}.trace.jsonl`);
const lines = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
ok(lines.length === 4 && lines[0].run === d1 && lines[0].units === 3 && lines[0].exit?.state, `the trace file holds a first line naming the run and the 3 trace lines (${lines.length} lines)`);
ok(lines[1]?.kind === 'pair' && lines[1]?.unit === 'a' && lines[2]?.kind === 'new-unit' && lines[2]?.unit === 'b' && lines[3]?.kind === 'lap' && lines[3]?.file === 'x.ts' && lines[3]?.endMs === 9, 'each line keeps its kind and its fields (pair, new-unit, lap)');
const out2 = fs.mkdtempSync(path.join(os.tmpdir(), 'utd-out-'));
const env2 = { ...process.env, LEAN_UNIT_TRACE_DIR: out2 }; delete env2.LEAN_UNIT_TRACE;
const d2 = await run(env2);
ok(fs.readdirSync(out2).length === 0, 'without LEAN_UNIT_TRACE=1 no trace file is written');
for (const d of [d1, d2, out, out2]) fs.rmSync(d, { recursive: true, force: true });
if (failed) { console.log(`unit-trace-dir: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`unit-trace-dir: ${checks} checks pass`);
