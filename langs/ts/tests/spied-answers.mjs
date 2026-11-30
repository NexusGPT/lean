#!/usr/bin/env node
// (design/spied-answers.md) a handed-out function calls the callback it was driven with and reads a member of what the
// callback answered (`const gate = next(); if (!gate || !gate.open) return`): lean's spy of that callback answered a handle
// of lean's; the test's spy returns the literal of the reads made of it, so the case is admitted and the statements after
// the guard are completed. Fixture tests/fixtures/spied-answers/gate.ts `Desk.guard`. `node tests/spied-answers.mjs`
// passes; `--break` runs with LEAN_BREAK=spied-answers and must fail.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const run = (extra) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'spied-answers', 'gate.ts'), '--unit', 'Desk.guard', '--n', '30', '--seed', '1', '--no-project', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  return p;
};
const checks = (p, label) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const st = p?.statements ?? {};
  ok(p && st.reached === st.listed && (st.unreached ?? []).length === 0, `a case completes the statements after the callback's guard (reached ${st.reached} of ${st.listed}, unreached ${JSON.stringify(st.unreached)})`);
  ok(p && p.check?.passed === p.cases, `the test passes lean's runner model (${JSON.stringify(p?.check ?? null)})`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else for (const sw of ['spied-answers']) { const f = checks(run(sw), `LEAN_BREAK=${sw}`); console.log(`${sw}: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log(`spied-answers --break: ${failed} switch(es) left the checks green`); process.exit(1); } console.log('spied-answers --break: every switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`spied-answers: ${failed} check(s) failed`); process.exit(1); }
console.log('spied-answers: 2 checks pass');
