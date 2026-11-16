#!/usr/bin/env node
// (lane m-speed, design/memory-stop.md) a runner child or a lean worker the engine stops at its heap limit is named so:
// a new unit whose call outgrows a small worker heap ends ASK "stopped on memory: the runner child passed its heap
// limit (...)", its row's coverage failed:memory (pr.mjs coverageOf); a changed unit's lane B worker the same
// (exec/run.mjs runPair); a worker that does the same leaves state `memory`
// (ci/supervise.mjs), never crash. `node tests/memory-stop.mjs` passes; `--break` (LEAN_BREAK=memory-stop: the exit
// and its last words, and crash, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'memory-stop'].filter(Boolean).join(',');
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-stop-'));
fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'lean-memory-stop', private: true, type: 'module' }));
fs.writeFileSync(path.join(dir, 'src', 'hog.js'), "export function hog(n) { const a = []; for (let i = 0; i < 1e5; i++) a.push(new Array(1e6)); return typeof n === 'number' ? a.length + n : 0; }\n");
const out = path.join(dir, 'hog.json');
spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', 'hog.js'), '--unit', 'hog', '--n', '2', '--seed', '1', '--dafny-seconds', '5', '--out', out], { encoding: 'utf8', env: { ...process.env, LEAN_WORKER_HEAP_MB: '512' }, cwd: dir, timeout: 600000 });
let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { r = null; }
ok(r?.verdict === 'ASK' && /^stopped on memory: the runner child passed its heap limit \(.*JavaScript heap out of memory/.test(String(r?.reason ?? '')), `a new unit whose call outgrows a 512 MB heap ends ASK stopped on memory (${r?.verdict}: ${String(r?.reason ?? '').slice(0, 160)})`);
const { coverageOf } = await import('../pr.mjs');
ok(r && coverageOf(r) === 'failed:memory', `its row's coverage is failed:memory (${r ? coverageOf(r) : null})`);
// the pair path: lane B's worker for a changed unit whose candidate outgrows the same heap (exec/run.mjs runPair)
fs.writeFileSync(path.join(dir, 'src', 'p.js'), "export function grow(n) { return typeof n === 'number' ? n + 1 : 0; }\n");
fs.writeFileSync(path.join(dir, 'src', 'c.js'), "export function grow(n) { const a = []; for (let i = 0; i < 1e5; i++) a.push(new Array(1e6)); return typeof n === 'number' ? a.length + n : 0; }\n");
const pout = path.join(dir, 'pair.json');
spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'src', 'p.js'), '--candidate', path.join(dir, 'src', 'c.js'), '--unit', 'grow', '--n', '2', '--seed', '1', '--dafny-seconds', '5', '--out', pout], { encoding: 'utf8', env: { ...process.env, LEAN_WORKER_HEAP_MB: '512' }, cwd: dir, timeout: 600000 });
let pr = null; try { pr = JSON.parse(fs.readFileSync(pout, 'utf8')); } catch { pr = null; }
const prReason = String(pr?.certificate?.lanes?.B?.reason ?? pr?.reason ?? '');
ok(/stopped on memory: the lane B worker passed its heap limit \(.*JavaScript heap out of memory/.test(prReason) && coverageOf(pr) === 'failed:memory', `a changed unit whose candidate outgrows a 512 MB heap: lane B stopped on memory, failed:memory (${pr?.verdict}, ${pr ? coverageOf(pr) : null}: ${prReason.slice(0, 160)})`);
// the worker above the units: supervise() with a worker that outgrows its heap
const { supervise } = await import('../ci/supervise.mjs');
const wdir = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-stop-worker-'));
try { await supervise(wdir, { command: process.execPath, args: ['--max-old-space-size=40', '-e', 'const a = []; for (;;) a.push(new Array(1e5).fill(1));'], timeoutMs: 120000, env: process.env }); } catch { /* no tasks to reconcile in this folder */ }
let w = null; try { w = JSON.parse(fs.readFileSync(path.join(wdir, 'worker-exit.json'), 'utf8')); } catch { w = null; }
ok(w?.state === 'memory' && /^stopped on memory: the lean worker passed its heap limit/.test(String(w?.reason ?? '')), `a worker that outgrows its heap leaves state memory, not crash (${w?.state}: ${String(w?.reason ?? '').slice(0, 120)})`);
fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(wdir, { recursive: true, force: true });
if (failed) { console.log(`memory-stop: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`memory-stop: ${checks} checks pass`);
