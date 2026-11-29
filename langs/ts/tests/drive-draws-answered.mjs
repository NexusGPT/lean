#!/usr/bin/env node
// (design/drive-draws-answered.md) a member read through a drive's argument is an answer of the world: with drive-throw-unblock present,
// the search's tries change such members (`world drive#0.arg0.<member>... := fake`). No statement gain on this fixture alone.
// Fixture tests/fixtures/drive-draws/throttle.ts `Throttle.enforce`: a member hands out (req, res, next); a member of req
// under a computed name, a lookup in a WeakMap of Maps of the receiver, a guard on both, a method of the looked-up value,
// types read as `any`. `node tests/drive-draws-answered.mjs` passes; `--break` runs with LEAN_BREAK=drive-draws-answered and must fail.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const run = (extra) => {
  const env = { ...process.env, LEAN_MEASURE_SEARCH: '1', LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'drive-draws', 'throttle.ts'), '--unit', 'Throttle.enforce', '--n', '30', '--seed', '1', '--no-project', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  return p;
};
const changeOf = (row) => String(row?.[6] ?? '');
const checks = (p, label) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const trace = p?.search?.trace ?? [];
  const n = trace.filter((row) => /^world drive#\d+(?:\.call\d+)?\.arg\d+\./.test(changeOf(row))).length;
  ok(p && trace.length > 0, `the written test's search left a trace (${trace.length} tries)`);
  ok(n > 0, `a try changes a member read through the drive's argument (${n} of ${trace.length} tries)`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else { const f = checks(run('drive-draws-answered'), 'LEAN_BREAK=drive-draws-answered'); console.log(`drive-draws-answered: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log('drive-draws-answered --break: the switch left the checks green'); process.exit(1); } console.log('drive-draws-answered --break: the switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`drive-draws-answered: ${failed} check(s) failed`); process.exit(1); }
console.log('drive-draws-answered: 2 checks pass');
