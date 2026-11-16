#!/usr/bin/env node
// (lane r3-runner-globals, design/runner-globals.md) The runner model gives each dialect's own globals, by the runner the
// file's package declares: one test block per dialect in fixtures/runner-globals (no repository named), each a file the
// runner collects by its name:
//   qunit    QUnit.module('clamp')#1, run on the global `QUnit`: 2 tests passed
//   mocha    describe('clamp')#1, its tests written with `context` and `specify`: 2 tests passed
//   jasmine  describe('clamp')#1, a test using `spyOn` and `fail`: 2 tests passed
//   node langs/ts/tests/runner-globals.mjs           green
//   node langs/ts/tests/runner-globals.mjs --break   under LEAN_BREAK=runner-globals every case is red
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
let bad = 0;
const CASES = [['qunit', "QUnit.module('clamp')#1"], ['mocha', "describe('clamp')#1"], ['jasmine', "describe('clamp')#1"]];
for (const [d, unit] of CASES) {
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: brk ? 'runner-globals' : '' };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'runner-globals', d, 'clamp.test.js'), '--unit', unit, '--n', '5', '--no-project', '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let res = null; try { res = JSON.parse(r.stdout); } catch { res = null; }
  const recs = res?.certificate?.newUnit?.records ?? res?.certificate?.lanes?.B?.records ?? [];
  const tests = res?.certificate?.lanes?.B?.tests ?? res?.certificate?.newUnit?.tests ?? null;
  const unbound = JSON.stringify(res ?? {}).match(/[A-Za-z]+ is not defined/)?.[0] ?? null;
  const ok = !!res && !unbound && (tests?.passed ?? 0) === 2 && (tests?.failed ?? 0) === 0;
  const pass = brk ? !ok : ok;
  if (!pass) bad++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${d}${brk ? ' (red wanted)' : ''}: ${res?.verdict ?? 'no result'}, tests ${JSON.stringify(tests)}, unbound ${unbound}, records ${recs.map((x) => x.kind).join(',')}`);
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
