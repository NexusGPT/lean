#!/usr/bin/env node
// (lane r3-entry, design/entry-collect.md) A test file is collected through the entry a test script's page loads:
// fixtures/entry-collect's `test-unit` script opens test/Page.html, whose module script test/all.unit.js imports
// test/clamp.tests.js, and whose remote script names qunit (the page declares QUnit; the package does not):
//   clamp     QUnit.module('clamp')#1 in the imported file: read as a runner block under QUnit's globals, 2 tests passed
//   area      a helper function of a collected test file (no block): its loads take QUnit's globals, so it is read as a
//             new unit, never stopped on "QUnit is not defined"
//   orphan    QUnit.module('orphan')#1 in a file no entry imports: not collected, as before
//   node langs/ts/tests/entry-collect.mjs           green
//   node langs/ts/tests/entry-collect.mjs --break   under LEAN_BREAK=entry-collect the clamp block is not collected: red
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
const run = (file, unit) => {
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: brk ? 'entry-collect' : '' };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'entry-collect', 'test', file), '--unit', unit, '--n', '5', '--no-project', '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout); } catch { return null; }
};
const tests = (res) => res?.certificate?.lanes?.B?.tests ?? res?.certificate?.newUnit?.tests ?? null;
const c = run('clamp.tests.js', "QUnit.module('clamp')#1"), o = run('orphan.tests.js', "QUnit.module('orphan')#1");
const okC = (tests(c)?.passed ?? 0) === 2 && (tests(c)?.failed ?? 0) === 0;
const okO = !tests(o) || (tests(o)?.passed ?? 0) === 0;
const a = run('area.tests.js', 'area'), okA = !!a && !/is not defined/.test(JSON.stringify(a)) && a.verdict !== 'ASK';
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}: ${got}`); };
say(brk ? !okC : okC, `clamp: collected through the page's entry, run under QUnit's globals${brk ? ' (red wanted)' : ''}`, `${c?.verdict}, tests ${JSON.stringify(tests(c))}, ${String(c?.reason ?? '').slice(0, 100)}`);
say(brk ? !okA : okA, `area: a helper of a collected test file loads with the runner's globals${brk ? ' (red wanted)' : ''}`, `${a?.verdict}, ${String(a?.reason ?? '').slice(0, 100)}`);
if (!brk) say(okO, 'orphan: a file no entry imports is not collected', `${o?.verdict}, tests ${JSON.stringify(tests(o))}, ${String(o?.reason ?? '').slice(0, 100)}`);
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
