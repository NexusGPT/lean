#!/usr/bin/env node
// (design/bound-receivers.md) a lookup's result bound to a name (`const l = ledgers?.get(g)`) on which a method is called
// later, through an object and a destructured name in another callback (`async ({ l, t }) => await l.undo(t.id)`): the
// lookup answers a handle or a falsy value, never a truthy non-object, so the statements behind the guard, the numeric
// conversion's among them, are completed. Fixture tests/fixtures/bound-receivers/throttle.ts `Throttle.enforce`.
// `node tests/bound-receivers.mjs` passes; `--break` runs with LEAN_BREAK=bound-receivers and must fail.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const run = (extra) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'bound-receivers', 'throttle.ts'), '--unit', 'Throttle.enforce', '--n', '30', '--seed', '1', '--no-project', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  return p;
};
const checks = (p, label) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const st = p?.statements ?? {};
  ok(p && st.reached === st.listed && (st.unreached ?? []).length === 0, `a case completes the statements behind the lookup's guard (reached ${st.reached} of ${st.listed}, unreached ${JSON.stringify(st.unreached)})`);
  ok(p && p.check?.passed === p.cases, `the test passes lean's runner model (${JSON.stringify(p?.check ?? null)})`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else for (const sw of ['bound-receivers']) { const f = checks(run(sw), `LEAN_BREAK=${sw}`); console.log(`${sw}: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log(`bound-receivers --break: ${failed} switch(es) left the checks green`); process.exit(1); } console.log('bound-receivers --break: every switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`bound-receivers: ${failed} check(s) failed`); process.exit(1); }
console.log('bound-receivers: 2 checks pass');
