#!/usr/bin/env node
// (design/drive-throw-unblock.md) a run whose drive threw is a thrown run for the search: its unblock moves (a fault taken back, a
// value made a handle) appear in the trace.
// Fixture tests/fixtures/drive-draws/throttle.ts `Throttle.enforce`: a member hands out (req, res, next); a member of req
// under a computed name, a lookup in a WeakMap of Maps of the receiver, a guard on both, a method of the looked-up value,
// types read as `any`. `node tests/drive-throw-unblock.mjs` passes; `--break` runs with LEAN_BREAK=drive-throw-unblock and must fail.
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
  const n = trace.filter((row) => /^world (?:fault:)?this\.[^ ]*\[held\][^ ]* := (?:ok|fake)$/.test(changeOf(row))).length;
  ok(p && trace.length > 0, `the written test's search left a trace (${trace.length} tries)`);
  ok(n > 0, `an unblock move on the held value's answers (a drive's throw reached the search) (${n} of ${trace.length} tries)`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else { const f = checks(run('drive-throw-unblock'), 'LEAN_BREAK=drive-throw-unblock'); console.log(`drive-throw-unblock: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log('drive-throw-unblock --break: the switch left the checks green'); process.exit(1); } console.log('drive-throw-unblock --break: the switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`drive-throw-unblock: ${failed} check(s) failed`); process.exit(1); }
console.log('drive-throw-unblock: 2 checks pass');
