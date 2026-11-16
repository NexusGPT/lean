#!/usr/bin/env node
// (lane m-speed, design/load-cpu-bound.md) a module's load is bounded by its own CPU time, not by the wall: a load whose
// thread gets no CPU for 3 s (Atomics.wait: the wall a busy machine adds) and then runs a short loop is decided; a load
// that burns more CPU than its bound (2e9 iterations: about 3 s here) is stopped as the load budget, its text naming the CPU bound. `node tests/load-cpu-bound.mjs`
// passes; `--break` (LEAN_BREAK=load-cpu-bound: vm's 2000 ms wall timeout, as before) must fail. The same switch lets
// the thread's CPU decide a call's stop (guardedCall) and names the await's scaled wall (withTimeout): checked below.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'load-cpu-bound-'));
fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'lean-load-cpu-bound', private: true, type: 'module' }));
fs.writeFileSync(path.join(dir, 'src', 'slow.js'), [
  '// a load that waits 3 s of wall without CPU, then a short loop',
  'const cell = new Int32Array(new SharedArrayBuffer(4));',
  'Atomics.wait(cell, 0, 0, 3000);',
  'let s = 0; for (let i = 0; i < 3000000; i++) s += i % 7;',
  'export const READY = s > 0;',
  "export function twice(n) { return typeof n === 'number' ? n * 2 : 0; }",
].join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'src', 'hog.js'), [
  '// a load that burns seconds of CPU (an iteration count: the sandbox\'s clock is lean\'s own, not the CPU\'s)',
  'let s = 0; for (let i = 0; i < 2000000000; i++) s += i % 7;',
  'export const READY = s > 0;',
  "export function twice(n) { return typeof n === 'number' ? n * 2 : 0; }",
].join('\n') + '\n');
const run = (file) => {
  const out = path.join(dir, `${file}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'load-cpu-bound' : null].filter(Boolean).join(',') };
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', file), '--unit', 'twice', '--n', '3', '--seed', '1', '--dafny-seconds', '5', '--out', out], { encoding: 'utf8', env, cwd: dir, timeout: 600000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const slow = run('slow.js'), hog = run('hog.js');
ok(slow?.verdict === 'NEW' && (slow.records ?? []).some((x) => x.kind === 'new:proposed-test'), `a load of little CPU in over 3 s of wall is decided (${slow?.verdict} ${String(slow?.reason ?? '').slice(0, 120)})`);
ok(hog?.verdict === 'ASK' && /load budget/.test(String(hog?.reason ?? '')) && /CPU bound/.test(String(hog?.reason ?? '')), `a load that burns more CPU than its bound is stopped at its CPU bound (${hog?.verdict} ${String(hog?.reason ?? '').slice(0, 160)})`);
// the call bound (exec/run.mjs guardedCall), in this process: vm's wall is ms x the load factor read at the call; when it
// fires the thread's CPU decides: a call that spins is a timeout of the code at about ms of wall (at an idle machine, as
// before); a call starved of a core is the harness's stop (no observation), never a timeout of the code
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'load-cpu-bound'].filter(Boolean).join(',');
const { guardedCall, readLoadFactor } = await import('../exec/run.mjs');
const ctx = vm.createContext({ Atomics, SharedArrayBuffer, Int32Array });
const env = { ctx, trace: [], pending: [], timers: { queue: [] } };
const sleeper = (ms) => vm.runInContext(`(() => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ${ms}); return 42; })`, ctx);
const spinner = vm.runInContext('(() => { let s = 0; for (;;) s++; })', ctx);
const callOf = (fn, ms) => { env.timeoutStop = null; const t0 = Date.now(); try { return { value: guardedCall(env, fn, ms), stop: env.timeoutStop ?? null, wallMs: Date.now() - t0 }; } catch (e) { return { threw: e?.message, stop: env.timeoutStop ?? null, wallMs: Date.now() - t0 }; } };
const factor = readLoadFactor();
const spun = callOf(spinner, 300), starved = callOf(sleeper(3000), 300);
ok(spun.threw === '__timeout__' && spun.stop?.bound === 'call' && !spun.stop.guard && spun.stop.cpuMs >= 270 && spun.wallMs < 300 * factor + 1500, `a call that spins is a timeout of the code at about its bound of wall (300 ms x factor ${factor}): ${JSON.stringify(spun)}`);
ok(starved.threw === '__timeout__' && starved.stop?.guard === true && starved.stop.cpuMs < 270, `a call starved of a core (3 s blocked, 300 ms bound) is the harness's stop, not a timeout of the code: ${JSON.stringify(starved)}`);
// the await bound, through a unit: an await nothing settles is stopped by the scaled wall, the record naming the await's bound
fs.writeFileSync(path.join(dir, 'src', 'waits.js'), "export async function waiter(n) { await Atomics.waitAsync(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000).value; return typeof n === 'number' ? n : 0; }\n");
const waits = (() => { const out = path.join(dir, 'waits.json'); spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', 'waits.js'), '--unit', 'waiter', '--n', '3', '--seed', '1', '--dafny-seconds', '5', '--out', out], { encoding: 'utf8', env: { ...process.env }, cwd: dir, timeout: 300000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } })();
ok(waits?.verdict === 'ASK' && /timeout \(the await's wall bound of \d+ ms.*load factor [\d.]+\)/.test(String(waits?.reason ?? '')), `an await nothing settles is stopped by the scaled wall, the record naming the await's bound (${String(waits?.reason ?? '').slice(0, 200)})`);
// a unit every input of which the machine starves past the call's wall: named the harness's stop, never a timeout of the code
fs.writeFileSync(path.join(dir, 'src', 'starve.js'), "export function starve(n) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000); return typeof n === 'number' ? n : 0; }\n");
const starvedUnit = (() => { const out = path.join(dir, 'starve.json'); spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', 'starve.js'), '--unit', 'starve', '--n', '3', '--seed', '1', '--dafny-seconds', '5', '--out', out], { encoding: 'utf8', env: { ...process.env }, cwd: dir, timeout: 300000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } })();
ok(starvedUnit?.verdict === 'ASK' && /^harness: wall guard on every input \(3 of 3\)/.test(String(starvedUnit?.reason ?? '')) && starvedUnit?.harnessStops?.inputs === 3, `a unit every input of which was starved is the harness's stop, counted, never a timeout of the code (${starvedUnit?.verdict} ${String(starvedUnit?.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-cpu-bound: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`load-cpu-bound: ${checks} checks pass`);
