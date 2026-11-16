#!/usr/bin/env node
// (lane m-speed, design/load-cpu-bound.md) a module's load is bounded by its own CPU time, not by the wall: a load whose
// thread gets no CPU for 3 s (Atomics.wait: the wall a busy machine adds) and then runs a short loop is decided; a load
// that burns more CPU than its bound (2e9 iterations: about 3 s here) is stopped as the load budget, its text naming the CPU bound. `node tests/load-cpu-bound.mjs`
// passes; `--break` (LEAN_BREAK=load-cpu-bound: vm's 2000 ms wall timeout, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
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
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-cpu-bound: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`load-cpu-bound: ${checks} checks pass`);
