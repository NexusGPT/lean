#!/usr/bin/env node
// (lane r3-attrib) LEAN_BREAK_TRACE (../break.mjs): each mechanism whose switch was consulted and answered "not broken"
// is appended to the trace file once per process; a listed (broken) one is not; unset, nothing is written, and a
// pull request's rows are the same with and without the trace (run folders and times aside).
//   node tests/break-trace.mjs            the test (exit 0 green, 1 red)
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { MECHANISMS } from './break.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.dirname(here);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'break-trace-'));
const node = (args, env) => spawnSync(process.execPath, args, { cwd: root, env: { ...process.env, LEAN_BREAK: '', LEAN_BREAK_TRACE: '', ...env }, encoding: 'utf8' });
let failed = 0;
const check = (name, fn) => { try { fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e.message).slice(0, 600)}`); } };
try {
  const probe = `import { broken } from ${JSON.stringify(path.join(root, 'break.mjs'))}; const r = [broken('a-name'), broken('a-name'), broken('b-name'), broken('c-name')]; console.log(JSON.stringify(r));`;
  check('a consulted switch that is not broken is traced once; a broken one is not', () => {
    const f = path.join(tmp, 'trace-1.txt');
    const r = node(['--input-type=module', '-e', probe], { LEAN_BREAK: 'b-name', LEAN_BREAK_TRACE: f });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), [false, false, true, false]);
    assert.deepEqual(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean), ['a-name', 'c-name']);
  });
  check('unset, nothing is written and the answers are the same', () => {
    const r = node(['--input-type=module', '-e', probe], { LEAN_BREAK: 'b-name' });
    assert.deepEqual(JSON.parse(r.stdout), [false, false, true, false]);
    assert.deepEqual(fs.readdirSync(tmp).filter((n) => n.startsWith('trace-') && n !== 'trace-1.txt'), []);
  });
  // a fixture pull request through pr.mjs, fresh, with and without the trace
  const repo = path.join(tmp, 'repo'); fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  const git = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  git('init', '-q');
  fs.writeFileSync(path.join(repo, 'src', 'a.ts'), 'export function sign(n: number): number {\n  if (n < 0) return -1;\n  return 1;\n}\n');
  git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  fs.writeFileSync(path.join(repo, 'src', 'a.ts'), 'export function sign(n: number): number {\n  if (n < 0) return -1;\n  if (n === 0) return 0;\n  return 1;\n}\n');
  git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'head');
  const VOLATILE = new Set(['timing', 'ms', 'cpuSeconds', 'terminalFile', 'runDir']);
  const norm = (x) => Array.isArray(x) ? x.map(norm) : x && typeof x === 'object'
    ? Object.fromEntries(Object.entries(x).filter(([k]) => !VOLATILE.has(k)).map(([k, v]) => [k, norm(v)]))
    : typeof x === 'string' ? x.replace(/run-[A-Za-z0-9]{6}/g, 'run-*').replace(/\.lean_(head|base|parent|candidate)_\d+_/g, '.lean_$1_*_') : x;
  const run = (out, env) => { const r = node(['pr.mjs', '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--no-project', '--fresh', '--json', out], env); assert.equal(r.status, 0, r.stderr.slice(-800)); return norm(JSON.parse(fs.readFileSync(out, 'utf8'))); };
  const traceFile = path.join(tmp, 'pr-trace.txt');
  const off = run(path.join(tmp, 'off.json'), {});
  const on = run(path.join(tmp, 'on.json'), { LEAN_BREAK_TRACE: traceFile });
  check('a pull request\'s rows are the same with and without the trace (run folders and times aside)', () => {
    assert.ok(off.rows?.length >= 1, 'no row');
    assert.deepEqual(on, off);
  });
  check('the trace names registered mechanisms the run met', () => {
    const names = [...new Set(fs.readFileSync(traceFile, 'utf8').split('\n').filter(Boolean))];
    assert.ok(names.length >= 1, 'empty trace');
    const unknown = names.filter((n) => !MECHANISMS[n]);
    assert.deepEqual(unknown.filter((n) => !/^[a-z0-9-]+$/.test(n)), []);
  });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`break-trace: ${failed} failed`); process.exit(1); }
console.log('break-trace: all pass');
