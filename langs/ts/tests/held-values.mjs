#!/usr/bin/env node
// (design/held-values.md, design/drive-throw-unblock.md) a statement behind the receiver's own collection holding one of
// the run's objects, where the value it holds is worked through (`this.open.get(ticket).close()`). Two fixtures:
// - direct.ts `Desk.finish`: the method's guard; held-values restates the held value and states the holding.
// - drive.ts `Desk.guard`: the same guard inside a function the method hands out (a drive), the held value's call
//   answering a seeded fault on the search's run: drive-throw-unblock takes the fault back, held-values states it.
// `node tests/held-values.mjs` passes; `--break` runs once per switch (held-values, drive-throw-unblock), each must fail.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const FX = path.join(here, 'fixtures', 'held-values');
const run = (file, unit, extra) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(FX, file), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  return p;
};
const checks = (label, extra) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const d = run('direct.ts', 'Desk.finish', extra), ds = d?.statements ?? {};
  ok(d && ds.reached === ds.listed && (ds.unreached ?? []).length === 0, `direct: a kept case completes the statements behind the held value (reached ${ds.reached} of ${ds.listed}, unreached ${JSON.stringify(ds.unreached)})`);
  ok(/\(self\.open, held_0, input_this_open_held_\);/.test(d?.text ?? ''), 'direct: the test gives the receiver\'s Map the call\'s argument with the restated held value');
  const h = run('drive.ts', 'Desk.guard', extra), hs = h?.statements ?? {};
  ok(h && hs.reached === hs.listed && (hs.unreached ?? []).length === 0, `drive: a kept case completes the statements behind the held value (reached ${hs.reached} of ${hs.listed}, unreached ${JSON.stringify(hs.unreached)})`);
  ok(/\(self\.open, input_drive_0_arg0, input_this_open_held_\);/.test(h?.text ?? ''), 'drive: the test gives the receiver\'s WeakMap the drive\'s argument with the restated held value');
  ok(h && h.check?.passed === h.cases && d && d.check?.passed === d.cases, `both tests pass lean's runner model (${JSON.stringify([d?.check, h?.check])})`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks('on', null);
else for (const sw of ['held-values', 'drive-throw-unblock']) { const f = checks(`LEAN_BREAK=${sw}`, sw); console.log(`${sw}: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log(`held-values --break: ${failed} switch(es) left the checks green`); process.exit(1); } console.log('held-values --break: every switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`held-values: ${failed} check(s) failed`); process.exit(1); }
console.log('held-values: 5 checks pass');
